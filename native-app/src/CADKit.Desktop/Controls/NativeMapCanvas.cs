using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Platform;
using Avalonia.Styling;
using Avalonia.Threading;
using CADKit.Desktop.Models;
using CADKit.Desktop.Services;

namespace CADKit.Desktop.Controls;

public sealed class NativeMapCanvas : Control
{
    private const double MinZoom = 4.0;
    private const double MaxZoom = 18.0;
    private const int MaxMemoryTiles = 220;

    private readonly Dictionary<string, Bitmap> _tileCache = new();
    private readonly LinkedList<string> _tileLru = new();
    private readonly HashSet<string> _pendingTiles = new();

    private double _centerLat = 52.5200;
    private double _centerLon = 13.4050;
    private double _zoom = 12.0;

    private GisToolMode _toolMode = GisToolMode.Inspect;
    private double _stageRadiusKm = 5.0;
    private string _polygonStatus = "ok";
    private bool _showIsochrone = true;
    private bool _includeFfDelay = true;
    private bool _emergencyRights = true;
    private bool _offlineTilesOnly;

    private List<LatLng> _polygonRing = new();
    private List<RealOsmStation> _stations = new();
    private string? _selectedStationId;
    private LatLng? _routeTarget;
    private List<LatLng>? _routeCoordinates;
    private bool _routeIsRoad = true;

    private bool _isPanning;
    private Point _pointerDownScreen;
    private Point _lastPanScreen;
    private bool _pointerMovedSignificantly;

    private int _draggingVertexIndex = -1;
    private int _hoveredVertexIndex = -1;
    private RealOsmStation? _hoveredStation;

    public event Action<double, double, double, double, double>? ViewportChanged;
    public event Action<LatLng?>? CursorMoved;
    public event Action<LatLng>? MapClicked;
    public event Action<int, LatLng>? VertexDragged;
    public event Action<int>? VertexRemoved;
    public event Action<string>? StationSelected;

    public double CenterLat => _centerLat;
    public double CenterLon => _centerLon;
    public double Zoom => _zoom;

    public NativeMapCanvas()
    {
        ClipToBounds = true;
        ActualThemeVariantChanged += (_, _) => InvalidateVisual();
    }

    public void SetState(
        List<LatLng> polygonRing,
        List<RealOsmStation> stations,
        string? selectedStationId,
        double stageRadiusKm,
        string polygonStatus,
        GisToolMode toolMode,
        bool showIsochrone,
        bool includeFfDelay,
        bool emergencyRights,
        bool offlineTilesOnly,
        LatLng? routeTarget,
        List<LatLng>? routeCoordinates,
        bool routeIsRoad)
    {
        _polygonRing = polygonRing;
        _stations = stations;
        _selectedStationId = selectedStationId;
        _stageRadiusKm = stageRadiusKm;
        _polygonStatus = polygonStatus;
        _toolMode = toolMode;
        _showIsochrone = showIsochrone;
        _includeFfDelay = includeFfDelay;
        _emergencyRights = emergencyRights;
        _offlineTilesOnly = offlineTilesOnly;
        _routeTarget = routeTarget;
        _routeCoordinates = routeCoordinates;
        _routeIsRoad = routeIsRoad;

        UpdateCursor();
        InvalidateVisual();
    }

    public void SetView(double lat, double lon, double zoom, bool notify = true)
    {
        _centerLat = Math.Clamp(lat, -85.0, 85.0);
        _centerLon = Math.Clamp(lon, -180.0, 180.0);
        _zoom = Math.Clamp(zoom, MinZoom, MaxZoom);
        InvalidateVisual();

        if (notify)
            RaiseViewportChanged();
    }

    public void FitBounds(double south, double west, double north, double east)
    {
        var w = Bounds.Width > 100 ? Bounds.Width : 900;
        var h = Bounds.Height > 100 ? Bounds.Height : 600;

        var cLat = (south + north) / 2.0;
        var cLon = (west + east) / 2.0;

        var bestZoom = 12.0;
        for (var z = 16.0; z >= 4.0; z -= 0.25)
        {
            var sw = GisMath.LatLonToWorldPixel(south, west, z);
            var ne = GisMath.LatLonToWorldPixel(north, east, z);
            var dx = Math.Abs(ne.X - sw.X);
            var dy = Math.Abs(sw.Y - ne.Y);
            if (dx <= w * 0.78 && dy <= h * 0.78)
            {
                bestZoom = z;
                break;
            }
        }

        SetView(cLat, cLon, bestZoom, notify: true);
    }

    public void ZoomBy(double delta)
    {
        SetView(_centerLat, _centerLon, _zoom + delta, notify: true);
    }

    public (double South, double West, double North, double East) GetCurrentBounds()
    {
        var w = Bounds.Width > 10 ? Bounds.Width : 900;
        var h = Bounds.Height > 10 ? Bounds.Height : 600;
        var topLeft = ScreenToGeo(new Point(0, 0), w, h);
        var bottomRight = ScreenToGeo(new Point(w, h), w, h);
        return (bottomRight.Lat, topLeft.Lon, topLeft.Lat, bottomRight.Lon);
    }

    protected override void OnSizeChanged(SizeChangedEventArgs e)
    {
        base.OnSizeChanged(e);
        InvalidateVisual();
        RaiseViewportChanged();
    }

    protected override void OnPointerWheelChanged(PointerWheelEventArgs e)
    {
        base.OnPointerWheelChanged(e);
        if (Math.Abs(e.Delta.Y) < 0.001)
            return;

        var mouse = e.GetPosition(this);
        var beforeGeo = ScreenToGeo(mouse, Bounds.Width, Bounds.Height);

        var nextZoom = Math.Clamp(_zoom + (e.Delta.Y > 0 ? 0.65 : -0.65), MinZoom, MaxZoom);
        if (Math.Abs(nextZoom - _zoom) < 0.001)
            return;

        _zoom = nextZoom;

        var worldBefore = GisMath.LatLonToWorldPixel(beforeGeo.Lat, beforeGeo.Lon, _zoom);
        var targetCenterWorldX = worldBefore.X - (mouse.X - (Bounds.Width / 2.0));
        var targetCenterWorldY = worldBefore.Y - (mouse.Y - (Bounds.Height / 2.0));
        var nextCenter = GisMath.WorldPixelToLatLon(targetCenterWorldX, targetCenterWorldY, _zoom);

        _centerLat = nextCenter.Lat;
        _centerLon = nextCenter.Lon;

        InvalidateVisual();
        RaiseViewportChanged();
        e.Handled = true;
    }

    protected override void OnPointerPressed(PointerPressedEventArgs e)
    {
        base.OnPointerPressed(e);
        var pos = e.GetPosition(this);
        var props = e.GetCurrentPoint(this).Properties;

        if (props.IsRightButtonPressed || props.PointerUpdateKind == PointerUpdateKind.RightButtonPressed)
        {
            var vertexIdx = HitTestVertex(pos);
            if (vertexIdx >= 0 && _polygonRing.Count > 3)
            {
                VertexRemoved?.Invoke(vertexIdx);
                e.Handled = true;
            }
            return;
        }

        if (!props.IsLeftButtonPressed)
            return;

        var hitVertex = HitTestVertex(pos);
        if (hitVertex >= 0)
        {
            _draggingVertexIndex = hitVertex;
            e.Pointer.Capture(this);
            UpdateCursor();
            e.Handled = true;
            return;
        }

        var hitStation = HitTestStation(pos);
        if (hitStation is not null && _toolMode != GisToolMode.Draw)
        {
            StationSelected?.Invoke(hitStation.Id);
            e.Handled = true;
            return;
        }

        _isPanning = true;
        _pointerDownScreen = pos;
        _lastPanScreen = pos;
        _pointerMovedSignificantly = false;
        e.Pointer.Capture(this);
        UpdateCursor();
        e.Handled = true;
    }

    protected override void OnPointerMoved(PointerEventArgs e)
    {
        base.OnPointerMoved(e);
        var pos = e.GetPosition(this);

        if (_draggingVertexIndex >= 0 && _draggingVertexIndex < _polygonRing.Count)
        {
            var nextGeo = ScreenToGeo(pos, Bounds.Width, Bounds.Height);
            var rounded = new LatLng(Math.Round(nextGeo.Lat, 6), Math.Round(nextGeo.Lon, 6));
            _polygonRing[_draggingVertexIndex] = rounded;
            VertexDragged?.Invoke(_draggingVertexIndex, rounded);
            CursorMoved?.Invoke(rounded);
            InvalidateVisual();
            e.Handled = true;
            return;
        }

        if (_isPanning)
        {
            var dx = pos.X - _lastPanScreen.X;
            var dy = pos.Y - _lastPanScreen.Y;
            _lastPanScreen = pos;

            if (Math.Abs(pos.X - _pointerDownScreen.X) > 4 || Math.Abs(pos.Y - _pointerDownScreen.Y) > 4)
            {
                _pointerMovedSignificantly = true;
            }

            var centerWorld = GisMath.LatLonToWorldPixel(_centerLat, _centerLon, _zoom);
            var nextCenter = GisMath.WorldPixelToLatLon(centerWorld.X - dx, centerWorld.Y - dy, _zoom);
            _centerLat = nextCenter.Lat;
            _centerLon = nextCenter.Lon;

            CursorMoved?.Invoke(ScreenToGeo(pos, Bounds.Width, Bounds.Height));
            InvalidateVisual();
            e.Handled = true;
            return;
        }

        CursorMoved?.Invoke(ScreenToGeo(pos, Bounds.Width, Bounds.Height));

        var prevHoverVertex = _hoveredVertexIndex;
        var prevHoverStation = _hoveredStation;
        _hoveredVertexIndex = HitTestVertex(pos);
        _hoveredStation = _hoveredVertexIndex < 0 ? HitTestStation(pos) : null;

        if (prevHoverVertex != _hoveredVertexIndex || prevHoverStation != _hoveredStation)
        {
            UpdateCursor();
            InvalidateVisual();
        }
    }

    protected override void OnPointerReleased(PointerReleasedEventArgs e)
    {
        base.OnPointerReleased(e);
        var pos = e.GetPosition(this);

        if (_draggingVertexIndex >= 0)
        {
            _draggingVertexIndex = -1;
            e.Pointer.Capture(null);
            UpdateCursor();
            InvalidateVisual();
            e.Handled = true;
            return;
        }

        if (_isPanning)
        {
            _isPanning = false;
            e.Pointer.Capture(null);
            UpdateCursor();

            if (!_pointerMovedSignificantly)
            {
                var geo = ScreenToGeo(pos, Bounds.Width, Bounds.Height);
                MapClicked?.Invoke(new LatLng(Math.Round(geo.Lat, 6), Math.Round(geo.Lon, 6)));
            }
            else
            {
                RaiseViewportChanged();
            }

            e.Handled = true;
        }
    }

    protected override void OnPointerExited(PointerEventArgs e)
    {
        base.OnPointerExited(e);
        if (!_isPanning && _draggingVertexIndex < 0)
        {
            _hoveredVertexIndex = -1;
            _hoveredStation = null;
            CursorMoved?.Invoke(null);
            InvalidateVisual();
        }
    }

    public override void Render(DrawingContext context)
    {
        base.Render(context);
        var w = Bounds.Width;
        var h = Bounds.Height;
        if (w <= 1 || h <= 1)
            return;

        var isDark = ActualThemeVariant != ThemeVariant.Light;
        var rect = new Rect(0, 0, w, h);

        using (context.PushClip(rect))
        {
            // 1. Canvas-Basis & Offline-Taktik-Raster
            var bgBrush = new SolidColorBrush(isDark ? Color.Parse("#090B0E") : Color.Parse("#F1F4F8"));
            context.FillRectangle(bgBrush, rect);
            DrawTacticalGrid(context, w, h, isDark);

            // 2. Native OSM-Kacheln (lokal gecacht + nativ auf CADKit Dark/Light eingefärbt)
            DrawMapTiles(context, w, h, isDark);

            // 3. Stufen-Referenzkreise (100 % Max & 90 % Leaderboard-Minimum)
            DrawStageReferenceCircles(context, w, h, isDark);

            // 4. 8-Minuten-Isochrone um ausgewählte Wache
            DrawSelectedStationIsochrone(context, w, h, isDark);

            // 5. Leitstellen-Polygon
            DrawDispatchPolygon(context, w, h, isDark);

            // 6. Anfahrtsroute (OSRM oder Offline-Luftlinie)
            DrawRoute(context, w, h, isDark);

            // 7. OSM-Wachen-Marker
            DrawStations(context, w, h, isDark);

            // 8. Ziehbarer Polygon-Vertex-Editor
            DrawVertexHandles(context, w, h, isDark);

            // 9. Hover-Tooltip für Wache
            DrawStationHoverTooltip(context, w, h, isDark);
        }
    }

    private void DrawTacticalGrid(DrawingContext context, double w, double h, bool isDark)
    {
        var gridPen = new Pen(new SolidColorBrush(isDark ? Color.Parse("#1294A3B8") : Color.Parse("#140F172A")), 1);
        const double step = 56.0;

        var centerWorld = GisMath.LatLonToWorldPixel(_centerLat, _centerLon, _zoom);
        var offsetX = -(centerWorld.X % step);
        var offsetY = -(centerWorld.Y % step);

        for (var x = offsetX; x < w; x += step)
        {
            context.DrawLine(gridPen, new Point(x, 0), new Point(x, h));
        }

        for (var y = offsetY; y < h; y += step)
        {
            context.DrawLine(gridPen, new Point(0, y), new Point(w, y));
        }
    }

    private void DrawMapTiles(DrawingContext context, double w, double h, bool isDark)
    {
        var tileZoom = Math.Clamp((int)Math.Round(_zoom), 2, 18);
        var scale = Math.Pow(2.0, _zoom - tileZoom);
        var tilePixelSize = 256.0 * scale;
        var tileCount = 1 << tileZoom;

        var centerWorldAtTileZ = GisMath.LatLonToWorldPixel(_centerLat, _centerLon, tileZoom);
        var halfW = w / (2.0 * scale);
        var halfH = h / (2.0 * scale);

        var minTileX = (int)Math.Floor((centerWorldAtTileZ.X - halfW) / 256.0);
        var maxTileX = (int)Math.Floor((centerWorldAtTileZ.X + halfW) / 256.0);
        var minTileY = Math.Max(0, (int)Math.Floor((centerWorldAtTileZ.Y - halfH) / 256.0));
        var maxTileY = Math.Min(tileCount - 1, (int)Math.Floor((centerWorldAtTileZ.Y + halfH) / 256.0));

        for (var ty = minTileY; ty <= maxTileY; ty++)
        {
            for (var tx = minTileX; tx <= maxTileX; tx++)
            {
                var wrappedX = ((tx % tileCount) + tileCount) % tileCount;
                var key = $"{(isDark ? "d" : "l")}_{tileZoom}_{wrappedX}_{ty}";

                if (_tileCache.TryGetValue(key, out var bmp))
                {
                    var screenX = ((tx * 256.0) - centerWorldAtTileZ.X) * scale + (w / 2.0);
                    var screenY = ((ty * 256.0) - centerWorldAtTileZ.Y) * scale + (h / 2.0);
                    context.DrawImage(bmp, new Rect(screenX, screenY, tilePixelSize + 0.6, tilePixelSize + 0.6));
                }
                else
                {
                    RequestTileAsync(key, tileZoom, wrappedX, ty, isDark);
                }
            }
        }
    }

    private void RequestTileAsync(string key, int z, int x, int y, bool isDark)
    {
        if (!_pendingTiles.Add(key))
            return;

        _ = Task.Run(async () =>
        {
            var bytes = await GisOnlineService.GetTileBytesAsync(z, x, y, _offlineTilesOnly);
            if (bytes is null || bytes.Length == 0)
            {
                Dispatcher.UIThread.Post(() => _pendingTiles.Remove(key));
                return;
            }

            try
            {
                using var ms = new MemoryStream(bytes);
                using var decoded = new Bitmap(ms);
                var styled = DecodeAndStyleTilePixels(decoded, isDark);

                Dispatcher.UIThread.Post(() =>
                {
                    _pendingTiles.Remove(key);
                    if (styled is null)
                        return;

                    var wb = new WriteableBitmap(styled.Size, styled.Dpi, styled.Format, styled.Alpha);
                    using (var fb = wb.Lock())
                    {
                        var stride = styled.Size.Width * 4;
                        if (fb.RowBytes == stride)
                        {
                            Marshal.Copy(styled.Pixels, 0, fb.Address, styled.Pixels.Length);
                        }
                        else
                        {
                            for (var row = 0; row < styled.Size.Height; row++)
                            {
                                Marshal.Copy(styled.Pixels, row * stride, fb.Address + (row * fb.RowBytes), stride);
                            }
                        }
                    }

                    AddTileToMemoryCache(key, wb);
                    InvalidateVisual();
                });
            }
            catch
            {
                Dispatcher.UIThread.Post(() => _pendingTiles.Remove(key));
            }
        });
    }

    private sealed record StyledTileBuffer(
        byte[] Pixels,
        PixelSize Size,
        Vector Dpi,
        PixelFormat Format,
        AlphaFormat Alpha);

    /// <summary>
    /// Färbt OSM-Rohkacheln 100 % nativ in CADKit Dark (Leitstellen-Schwarz) oder Apple Light um.
    /// </summary>
    private static StyledTileBuffer? DecodeAndStyleTilePixels(Bitmap rawBmp, bool isDark)
    {
        var size = rawBmp.PixelSize;
        if (size.Width <= 0 || size.Height <= 0)
            return null;

        var format = rawBmp.Format ?? PixelFormats.Bgra8888;
        var isBgra = format == PixelFormats.Bgra8888;
        var isRgba = format == PixelFormats.Rgba8888;
        if (!isBgra && !isRgba)
            return null;

        var stride = size.Width * 4;
        var pixels = new byte[stride * size.Height];
        var handle = GCHandle.Alloc(pixels, GCHandleType.Pinned);
        try
        {
            rawBmp.CopyPixels(new PixelRect(0, 0, size.Width, size.Height), handle.AddrOfPinnedObject(), pixels.Length, stride);
        }
        finally
        {
            handle.Free();
        }

        for (var i = 0; i < pixels.Length; i += 4)
        {
            double r, g, b;
            if (isBgra)
            {
                b = pixels[i] / 255.0;
                g = pixels[i + 1] / 255.0;
                r = pixels[i + 2] / 255.0;
            }
            else
            {
                r = pixels[i] / 255.0;
                g = pixels[i + 1] / 255.0;
                b = pixels[i + 2] / 255.0;
            }

            if (isDark)
            {
                // 1. Invertieren
                r = 1.0 - r;
                g = 1.0 - g;
                b = 1.0 - b;

                // 2. Hue-Rotate 180° (Wasser bleibt blau, Autobahnen/Grünflächen harmonisch)
                var hr = (-0.574 * r) + (1.430 * g) + (0.144 * b);
                var hg = (0.426 * r) + (0.430 * g) + (0.144 * b);
                var hb = (0.426 * r) + (1.430 * g) - (0.856 * b);

                // 3. Stark entsättigen für ruhige Leitstellen-Optik
                var lum = (0.2126 * hr) + (0.7152 * hg) + (0.0722 * hb);
                r = lum + ((hr - lum) * 0.24);
                g = lum + ((hg - lum) * 0.24);
                b = lum + ((hb - lum) * 0.28);

                // 4. Helligkeit, kühler Schiefer-Unterton & Lesbarkeit
                r = (r * 0.78) + 0.045;
                g = (g * 0.81) + 0.055;
                b = (b * 0.88) + 0.075;
            }
            else
            {
                // Light Mode: dezente Sättigung & Apple-Map-Ruhe
                var lum = (0.2126 * r) + (0.7152 * g) + (0.0722 * b);
                r = lum + ((r - lum) * 0.34);
                g = lum + ((g - lum) * 0.34);
                b = lum + ((b - lum) * 0.38);

                r = ((r - 0.5) * 0.96) + 0.51;
                g = ((g - 0.5) * 0.96) + 0.51;
                b = ((b - 0.5) * 0.96) + 0.515;
            }

            var outR = (byte)Math.Clamp((int)Math.Round(r * 255.0), 0, 255);
            var outG = (byte)Math.Clamp((int)Math.Round(g * 255.0), 0, 255);
            var outB = (byte)Math.Clamp((int)Math.Round(b * 255.0), 0, 255);

            if (isBgra)
            {
                pixels[i] = outB;
                pixels[i + 1] = outG;
                pixels[i + 2] = outR;
                pixels[i + 3] = 255;
            }
            else
            {
                pixels[i] = outR;
                pixels[i + 1] = outG;
                pixels[i + 2] = outB;
                pixels[i + 3] = 255;
            }
        }

        return new StyledTileBuffer(
            pixels,
            size,
            rawBmp.Dpi,
            format,
            rawBmp.AlphaFormat ?? AlphaFormat.Premul);
    }

    private void AddTileToMemoryCache(string key, Bitmap bitmap)
    {
        if (_tileCache.ContainsKey(key))
        {
            bitmap.Dispose();
            return;
        }

        _tileCache[key] = bitmap;
        _tileLru.AddLast(key);

        while (_tileLru.Count > MaxMemoryTiles && _tileLru.First is not null)
        {
            var oldestKey = _tileLru.First.Value;
            _tileLru.RemoveFirst();
            if (_tileCache.Remove(oldestKey, out var oldBmp))
            {
                oldBmp.Dispose();
            }
        }
    }

    private void DrawStageReferenceCircles(DrawingContext context, double w, double h, bool isDark)
    {
        var refCenter = GisMath.ComputePolygonCentroid(_polygonRing) ?? new LatLng(_centerLat, _centerLon);
        var centerPx = GeoToScreen(refCenter, w, h);
        var metersPerPx = GisMath.MetersPerPixel(refCenter.Lat, _zoom);
        if (metersPerPx <= 0.001)
            return;

        var fullRadiusPx = (_stageRadiusKm * 1000.0) / metersPerPx;
        var min90RadiusPx = fullRadiusPx * Math.Sqrt(0.9);

        var outerPen = new Pen(
            new SolidColorBrush(isDark ? Color.Parse("#6660A5FA") : Color.Parse("#702563EB")),
            1.4,
            dashStyle: new DashStyle(new[] { 6.0, 5.0 }, 0));

        var innerPen = new Pen(
            new SolidColorBrush(isDark ? Color.Parse("#4422C55E") : Color.Parse("#5515803D")),
            1.1,
            dashStyle: new DashStyle(new[] { 3.0, 4.0 }, 0));

        context.DrawEllipse(null, outerPen, centerPx, fullRadiusPx, fullRadiusPx);
        context.DrawEllipse(null, innerPen, centerPx, min90RadiusPx, min90RadiusPx);
    }

    private void DrawSelectedStationIsochrone(DrawingContext context, double w, double h, bool isDark)
    {
        if (!_showIsochrone || string.IsNullOrEmpty(_selectedStationId))
            return;

        var station = _stations.Find(s => s.Id == _selectedStationId);
        if (station is null)
            return;

        var pos = new LatLng(station.Lat, station.Lon);
        var centerPx = GeoToScreen(pos, w, h);
        var metersPerPx = GisMath.MetersPerPixel(station.Lat, _zoom);
        if (metersPerPx <= 0.001)
            return;

        var radiusM = GisMath.ComputeIsochroneRadiusMeters(station.IsVolunteer, _includeFfDelay, _emergencyRights);
        var radiusPx = radiusM / metersPerPx;

        var fill = new SolidColorBrush(isDark ? Color.Parse("#1A38BDF8") : Color.Parse("#1C0284C7"));
        var pen = new Pen(
            new SolidColorBrush(isDark ? Color.Parse("#8838BDF8") : Color.Parse("#990284C7")),
            1.4,
            dashStyle: new DashStyle(new[] { 5.0, 4.0 }, 0));

        context.DrawEllipse(fill, pen, centerPx, radiusPx, radiusPx);
    }

    private void DrawDispatchPolygon(DrawingContext context, double w, double h, bool isDark)
    {
        if (_polygonRing.Count < 2)
            return;

        var strokeColor = _polygonStatus switch
        {
            "over" => Color.Parse("#EF4444"),
            "below" => Color.Parse("#F59E0B"),
            _ => Color.Parse("#22C55E")
        };

        var fillAlpha = isDark ? (byte)34 : (byte)28;
        var fillColor = Color.FromArgb(fillAlpha, strokeColor.R, strokeColor.G, strokeColor.B);

        var pts = new Point[_polygonRing.Count];
        for (var i = 0; i < _polygonRing.Count; i++)
        {
            pts[i] = GeoToScreen(_polygonRing[i], w, h);
        }

        var geo = new StreamGeometry();
        using (var ctx = geo.Open())
        {
            ctx.BeginFigure(pts[0], isFilled: pts.Length >= 3);
            for (var i = 1; i < pts.Length; i++)
            {
                ctx.LineTo(pts[i]);
            }
            ctx.EndFigure(isClosed: pts.Length >= 3);
        }

        context.DrawGeometry(
            pts.Length >= 3 ? new SolidColorBrush(fillColor) : null,
            new Pen(new SolidColorBrush(strokeColor), 2.2),
            geo);
    }

    private void DrawRoute(DrawingContext context, double w, double h, bool isDark)
    {
        if (_routeCoordinates is not null && _routeCoordinates.Count >= 2)
        {
            var geo = new StreamGeometry();
            using (var ctx = geo.Open())
            {
                ctx.BeginFigure(GeoToScreen(_routeCoordinates[0], w, h), isFilled: false);
                for (var i = 1; i < _routeCoordinates.Count; i++)
                {
                    ctx.LineTo(GeoToScreen(_routeCoordinates[i], w, h));
                }
                ctx.EndFigure(isClosed: false);
            }

            var glowPen = new Pen(new SolidColorBrush(Color.Parse("#4438BDF8")), 6.0);
            var routePen = _routeIsRoad
                ? new Pen(new SolidColorBrush(Color.Parse("#38BDF8")), 3.0)
                : new Pen(new SolidColorBrush(Color.Parse("#38BDF8")), 2.6, dashStyle: new DashStyle(new[] { 6.0, 5.0 }, 0));

            context.DrawGeometry(null, glowPen, geo);
            context.DrawGeometry(null, routePen, geo);
        }

        if (_routeTarget is not null)
        {
            var p = GeoToScreen(_routeTarget.Value, w, h);
            var ringBrush = new SolidColorBrush(Color.Parse("#38BDF8"));
            var fillBrush = new SolidColorBrush(isDark ? Color.Parse("#0F172A") : Color.Parse("#FFFFFF"));
            context.DrawEllipse(new SolidColorBrush(Color.Parse("#3338BDF8")), null, p, 12, 12);
            context.DrawEllipse(fillBrush, new Pen(ringBrush, 2.2), p, 6, 6);
            context.DrawEllipse(ringBrush, null, p, 2.5, 2.5);
        }
    }

    private void DrawStations(DrawingContext context, double w, double h, bool isDark)
    {
        var borderColor = isDark ? Color.Parse("#0B0F17") : Color.Parse("#FFFFFF");
        var borderPen = new Pen(new SolidColorBrush(borderColor), 1.8);

        foreach (var station in _stations)
        {
            var p = GeoToScreen(new LatLng(station.Lat, station.Lon), w, h);
            if (p.X < -24 || p.X > w + 24 || p.Y < -24 || p.Y > h + 24)
                continue;

            var color = GetStationColor(station);
            var isSelected = station.Id == _selectedStationId;
            var isHovered = _hoveredStation?.Id == station.Id;

            if (isSelected)
            {
                var halo = Color.FromArgb(70, color.R, color.G, color.B);
                context.DrawEllipse(new SolidColorBrush(halo), new Pen(new SolidColorBrush(color), 1.6), p, 14, 14);
            }

            var r = isSelected ? 7.2 : isHovered ? 6.5 : 5.4;
            context.DrawEllipse(new SolidColorBrush(color), borderPen, p, r, r);
        }
    }

    private void DrawVertexHandles(DrawingContext context, double w, double h, bool isDark)
    {
        if (_polygonRing.Count == 0)
            return;

        if (_toolMode != GisToolMode.Draw && _polygonRing.Count > 40)
            return;

        var fill = new SolidColorBrush(isDark ? Color.Parse("#F8FAFC") : Color.Parse("#FFFFFF"));
        var stroke = new Pen(new SolidColorBrush(Color.Parse("#2563EB")), 2.0);
        var hoverStroke = new Pen(new SolidColorBrush(Color.Parse("#60A5FA")), 2.5);

        for (var i = 0; i < _polygonRing.Count; i++)
        {
            var p = GeoToScreen(_polygonRing[i], w, h);
            var active = i == _draggingVertexIndex || i == _hoveredVertexIndex;
            var r = active ? 6.2 : 4.5;
            context.DrawEllipse(fill, active ? hoverStroke : stroke, p, r, r);
        }
    }

    private void DrawStationHoverTooltip(DrawingContext context, double w, double h, bool isDark)
    {
        if (_hoveredStation is null)
            return;

        var p = GeoToScreen(new LatLng(_hoveredStation.Lat, _hoveredStation.Lon), w, h);
        var title = new FormattedText(
            _hoveredStation.Name,
            CultureInfo.CurrentCulture,
            FlowDirection.LeftToRight,
            new Typeface(FontFamily.Default, FontStyle.Normal, FontWeight.SemiBold),
            11.5,
            new SolidColorBrush(isDark ? Color.Parse("#F8FAFC") : Color.Parse("#0F172A")));

        var subtitle = new FormattedText(
            _hoveredStation.CategoryLabel,
            CultureInfo.CurrentCulture,
            FlowDirection.LeftToRight,
            new Typeface(FontFamily.Default, FontStyle.Normal, FontWeight.Normal),
            10.5,
            new SolidColorBrush(isDark ? Color.Parse("#9AA4B2") : Color.Parse("#475569")));

        var boxW = Math.Max(title.Width, subtitle.Width) + 20;
        var boxH = title.Height + subtitle.Height + 14;
        var bx = Math.Clamp(p.X - (boxW / 2.0), 8, Math.Max(8, w - boxW - 8));
        var by = p.Y - boxH - 14;
        if (by < 8) by = p.Y + 14;

        var bg = new SolidColorBrush(isDark ? Color.Parse("#EB121620") : Color.Parse("#F5FFFFFF"));
        var border = new Pen(new SolidColorBrush(isDark ? Color.Parse("#30FFFFFF") : Color.Parse("#CBD5E1")), 1.0);

        context.DrawRectangle(bg, border, new Rect(bx, by, boxW, boxH), 8, 8);
        context.DrawText(title, new Point(bx + 10, by + 6));
        context.DrawText(subtitle, new Point(bx + 10, by + 8 + title.Height));
    }

    private static Color GetStationColor(RealOsmStation station) => station.Org switch
    {
        OrganizationType.FW => station.IsVolunteer ? Color.Parse("#F59E0B") : Color.Parse("#EF4444"),
        OrganizationType.RD => Color.Parse("#22C55E"),
        OrganizationType.POL => Color.Parse("#3B82F6"),
        _ => Color.Parse("#94A3B8")
    };

    private Point GeoToScreen(LatLng geo, double w, double h)
    {
        var centerWorld = GisMath.LatLonToWorldPixel(_centerLat, _centerLon, _zoom);
        var ptWorld = GisMath.LatLonToWorldPixel(geo.Lat, geo.Lon, _zoom);
        return new Point((ptWorld.X - centerWorld.X) + (w / 2.0), (ptWorld.Y - centerWorld.Y) + (h / 2.0));
    }

    private LatLng ScreenToGeo(Point screen, double w, double h)
    {
        var centerWorld = GisMath.LatLonToWorldPixel(_centerLat, _centerLon, _zoom);
        var worldX = centerWorld.X + (screen.X - (w / 2.0));
        var worldY = centerWorld.Y + (screen.Y - (h / 2.0));
        return GisMath.WorldPixelToLatLon(worldX, worldY, _zoom);
    }

    private int HitTestVertex(Point pos)
    {
        if (_polygonRing.Count == 0 || (_toolMode != GisToolMode.Draw && _polygonRing.Count > 40))
            return -1;

        var w = Bounds.Width;
        var h = Bounds.Height;
        for (var i = 0; i < _polygonRing.Count; i++)
        {
            var p = GeoToScreen(_polygonRing[i], w, h);
            var dx = p.X - pos.X;
            var dy = p.Y - pos.Y;
            if ((dx * dx) + (dy * dy) <= 100.0)
                return i;
        }

        return -1;
    }

    private RealOsmStation? HitTestStation(Point pos)
    {
        var w = Bounds.Width;
        var h = Bounds.Height;
        RealOsmStation? closest = null;
        var bestDistSq = 144.0;

        foreach (var station in _stations)
        {
            var p = GeoToScreen(new LatLng(station.Lat, station.Lon), w, h);
            var dx = p.X - pos.X;
            var dy = p.Y - pos.Y;
            var d2 = (dx * dx) + (dy * dy);
            if (d2 < bestDistSq)
            {
                bestDistSq = d2;
                closest = station;
            }
        }

        return closest;
    }

    private void UpdateCursor()
    {
        if (_draggingVertexIndex >= 0 || _hoveredVertexIndex >= 0)
        {
            Cursor = new Cursor(StandardCursorType.SizeAll);
            return;
        }

        if (_hoveredStation is not null && _toolMode != GisToolMode.Draw)
        {
            Cursor = new Cursor(StandardCursorType.Hand);
            return;
        }

        Cursor = _toolMode switch
        {
            GisToolMode.Draw => new Cursor(StandardCursorType.Cross),
            GisToolMode.Route => new Cursor(StandardCursorType.Cross),
            _ => _isPanning ? new Cursor(StandardCursorType.SizeAll) : new Cursor(StandardCursorType.Arrow)
        };
    }

    private void RaiseViewportChanged()
    {
        var (s, w, n, e) = GetCurrentBounds();
        ViewportChanged?.Invoke(s, w, n, e, _zoom);
    }
}