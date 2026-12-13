using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Input.Platform;
using Avalonia.Interactivity;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Platform.Storage;
using CADKit.Desktop.Models;
using CADKit.Desktop.Services;

namespace CADKit.Desktop.Views.Modules;

public partial class GisMapView : UserControl
{
    private static readonly CultureInfo De = CultureInfo.GetCultureInfo("de-DE");

    private string _regionName = "Berlin Mitte";
    private int _stage = 1;
    private GisToolMode _toolMode = GisToolMode.Inspect;
    private string _orgFilter = "ALLE";
    private string _stationFilterText = string.Empty;

    private List<LatLng> _polygonRing = new();
    private List<RealOsmStation> _stations = new();
    private string? _selectedStationId;

    private List<LatLng>? _availableBoundaryRing;
    private string? _availableBoundaryName;

    private LatLng? _routeTarget;
    private List<LatLng>? _routeCoordinates;
    private RoadRouteResult? _routeRaw;
    private string? _routeNotice;

    private bool _isInitializing = true;
    private bool _hasAutoLoadedStations;
    private CancellationTokenSource? _stationsCts;
    private CancellationTokenSource? _routeCts;
    private CancellationTokenSource? _searchCts;

    public GisMapView()
    {
        InitializeComponent();

        MapCanvas.ViewportChanged += OnMapViewportChanged;
        MapCanvas.CursorMoved += OnMapCursorMoved;
        MapCanvas.MapClicked += OnMapClicked;
        MapCanvas.VertexDragged += OnMapVertexDragged;
        MapCanvas.VertexRemoved += OnMapVertexRemoved;
        MapCanvas.StationSelected += OnMapStationSelected;

        LoadPersistedState();
        _isInitializing = false;

        RefreshAllUi(saveState: false);
    }

    public void OnModuleActivated()
    {
        MapCanvas.InvalidateVisual();

        if (!_hasAutoLoadedStations && _stations.Count == 0 && OfflineOnlyCheck.IsChecked != true)
        {
            _hasAutoLoadedStations = true;
            _ = FetchStationsForCurrentBoundsAsync();
        }
    }

    private void LoadPersistedState()
    {
        var snap = GisOnlineService.LoadMapState();
        _regionName = string.IsNullOrWhiteSpace(snap.RegionName) ? "Berlin Mitte" : snap.RegionName;
        _stage = Math.Clamp(snap.Stage, 1, 7);
        _polygonRing = snap.PolygonRing is { Count: >= 3 }
            ? new List<LatLng>(snap.PolygonRing)
            : GisMath.CreateStagePolygonRing(snap.CenterLat, snap.CenterLon, GisMath.GetStageSpec(_stage).RadiusKm);
        _stations = snap.CachedStations ?? new List<RealOsmStation>();

        IsochroneCheck.IsChecked = snap.ShowIsochrone;
        FfDelayCheck.IsChecked = snap.IncludeFfDelay;
        EmergencyRightsCheck.IsChecked = snap.EmergencyRights;
        OfflineOnlyCheck.IsChecked = snap.OfflineTilesOnly;

        MapCanvas.SetView(snap.CenterLat, snap.CenterLon, snap.Zoom, notify: false);

        if (_stations.Count > 0)
        {
            StationsStatusText.Text = $"{_stations.Count} lokal gespeicherte Wachen geladen.";
        }
    }

    private void SaveCurrentState()
    {
        if (_isInitializing)
            return;

        GisOnlineService.SaveMapState(new GisMapStateSnapshot
        {
            RegionName = _regionName,
            CenterLat = Math.Round(MapCanvas.CenterLat, 6),
            CenterLon = Math.Round(MapCanvas.CenterLon, 6),
            Zoom = Math.Round(MapCanvas.Zoom, 2),
            Stage = _stage,
            PolygonRing = new List<LatLng>(_polygonRing),
            CachedStations = new List<RealOsmStation>(_stations),
            ShowIsochrone = IsochroneCheck.IsChecked == true,
            IncludeFfDelay = FfDelayCheck.IsChecked == true,
            EmergencyRights = EmergencyRightsCheck.IsChecked == true,
            OfflineTilesOnly = OfflineOnlyCheck.IsChecked == true
        });
    }

    private void RefreshAllUi(bool saveState = true)
    {
        RegionTitleText.Text = _regionName;

        var spec = GisMath.GetStageSpec(_stage);
        var areaKm2 = GisMath.ComputeSphericalPolygonAreaKm2(_polygonRing);
        var budget = GisMath.ComputeBudget(areaKm2, spec);

        foreach (var btn in StageButtonsGrid.Children.OfType<Button>())
        {
            btn.Classes.Set("active", btn.Tag?.ToString() == _stage.ToString(CultureInfo.InvariantCulture));
        }

        var modeTag = _toolMode switch
        {
            GisToolMode.Draw => "draw",
            GisToolMode.Route => "route",
            _ => "inspect"
        };
        foreach (var btn in ToolModeStack.Children.OfType<Button>())
        {
            btn.Classes.Set("active", btn.Tag?.ToString() == modeTag);
        }

        ModeHintText.Text = _toolMode switch
        {
            GisToolMode.Draw => "Klick: Polygon-Punkt setzen · Rechtsklick: löschen · © OpenStreetMap",
            GisToolMode.Route => "Klick auf Karte: Anfahrtsroute berechnen · © OpenStreetMap",
            _ => "Ziehen: Karte bewegen · Punkte ziehen · Rechtsklick: löschen · © OpenStreetMap"
        };

        // Flächen-Budget & Status-Klassen (ok / warn / danger)
        AreaValueText.Text = $"{budget.AreaKm2.ToString("N2", De)} km²";
        AreaLimitText.Text = $"Limit: {budget.MaxAreaKm2.ToString("N2", De)} km² (R {spec.RadiusKm:0} km · Min {budget.Min90AreaKm2.ToString("N2", De)} km²)";
        AreaRatioText.Text = $"{budget.RatioPercent.ToString("N1", De)} %";

        var fillPct = Math.Clamp(budget.RatioPercent, 0.0, 100.0);
        BudgetTrackGrid.ColumnDefinitions[0].Width = new GridLength(fillPct, GridUnitType.Star);
        BudgetTrackGrid.ColumnDefinitions[1].Width = new GridLength(Math.Max(0.0, 100.0 - fillPct), GridUnitType.Star);

        var statusClass = budget.Status switch
        {
            "over" => "danger",
            "below" => "warn",
            _ => "ok"
        };

        BudgetStatusText.Text = budget.Status switch
        {
            "over" => "Über Limit",
            "below" => "Unter 90 %",
            _ => "Optimal"
        };

        SetStatusClass(BudgetStatusBadge, statusClass);
        SetStatusClass(BudgetStatusText, statusClass);
        SetStatusClass(AreaRatioText, statusClass);
        SetStatusClass(BudgetFillBar, statusClass);

        RebuildStationsList();
        UpdateSelectedStationPanel();
        UpdateRouteSummaryCard();

        var filteredStations = GetFilteredStations();
        MapCanvas.SetState(
            _polygonRing,
            filteredStations,
            _selectedStationId,
            spec.RadiusKm,
            budget.Status,
            _toolMode,
            IsochroneCheck.IsChecked == true,
            FfDelayCheck.IsChecked == true,
            EmergencyRightsCheck.IsChecked == true,
            OfflineOnlyCheck.IsChecked == true,
            _routeTarget,
            _routeCoordinates,
            _routeRaw?.IsRoadRoute ?? true);

        UpdateCoordsHud(null);

        if (saveState)
            SaveCurrentState();
    }

    private static void SetStatusClass(StyledElement control, string activeStatus)
    {
        control.Classes.Set("ok", activeStatus == "ok");
        control.Classes.Set("warn", activeStatus == "warn");
        control.Classes.Set("danger", activeStatus == "danger");
    }

    private List<RealOsmStation> GetFilteredStations()
    {
        var q = _stationFilterText.Trim().ToLowerInvariant();
        return _stations.Where(s =>
        {
            if (_orgFilter != "ALLE" && !string.Equals(s.Org.ToString(), _orgFilter, StringComparison.OrdinalIgnoreCase))
                return false;

            if (string.IsNullOrEmpty(q))
                return true;

            var hay = $"{s.Name} {s.CategoryLabel} {s.Address ?? string.Empty} {s.OsmId}".ToLowerInvariant();
            return hay.Contains(q, StringComparison.Ordinal);
        }).ToList();
    }

    private void RebuildStationsList()
    {
        var allCount = _stations.Count;
        var fwCount = _stations.Count(s => s.Org == OrganizationType.FW);
        var rdCount = _stations.Count(s => s.Org == OrganizationType.RD);
        var polCount = _stations.Count(s => s.Org == OrganizationType.POL);

        foreach (var btn in OrgFilterGrid.Children.OfType<Button>())
        {
            var tag = btn.Tag?.ToString() ?? "ALLE";
            btn.Classes.Set("active", tag == _orgFilter);
            btn.Content = tag switch
            {
                "FW" => $"FW ({fwCount})",
                "RD" => $"RD ({rdCount})",
                "POL" => $"POL ({polCount})",
                _ => $"Alle ({allCount})"
            };
        }

        var filtered = GetFilteredStations();
        StationsCountText.Text = $"{filtered.Count} / {allCount}";

        StationsListStack.Children.Clear();
        foreach (var station in filtered.Take(80))
        {
            var isSelected = station.Id == _selectedStationId;
            var dotColor = station.Org switch
            {
                OrganizationType.FW => station.IsVolunteer ? "#F59E0B" : "#EF4444",
                OrganizationType.RD => "#22C55E",
                OrganizationType.POL => "#3B82F6",
                _ => "#94A3B8"
            };

            var rowGrid = new Grid
            {
                ColumnDefinitions = new ColumnDefinitions("Auto,*")
            };

            var dot = new Border
            {
                Width = 8,
                Height = 8,
                CornerRadius = new CornerRadius(999),
                Background = SolidColorBrush.Parse(dotColor),
                VerticalAlignment = VerticalAlignment.Top,
                Margin = new Thickness(0, 5, 9, 0)
            };
            Grid.SetColumn(dot, 0);

            var textStack = new StackPanel { Spacing = 1 };
            var nameBlock = new TextBlock
            {
                Text = station.Name,
                FontSize = 12,
                FontWeight = FontWeight.SemiBold,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            nameBlock.Classes.Add("kc-primary");

            var subText = string.IsNullOrWhiteSpace(station.Address)
                ? station.CategoryLabel
                : $"{station.CategoryLabel} · {station.Address}";
            var metaBlock = new TextBlock
            {
                Text = subText,
                FontSize = 10.5,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            metaBlock.Classes.Add("kc-muted");

            textStack.Children.Add(nameBlock);
            textStack.Children.Add(metaBlock);
            Grid.SetColumn(textStack, 1);

            rowGrid.Children.Add(dot);
            rowGrid.Children.Add(textStack);

            var itemBtn = new Button
            {
                Content = rowGrid,
                Tag = station.Id
            };
            itemBtn.Classes.Add("gis-station-item");
            if (isSelected)
                itemBtn.Classes.Add("active");

            itemBtn.Click += OnStationListItemClick;
            StationsListStack.Children.Add(itemBtn);
        }
    }

    private void UpdateSelectedStationPanel()
    {
        var station = _stations.FirstOrDefault(s => s.Id == _selectedStationId);
        if (station is null)
        {
            SelectedStationPanel.IsVisible = false;
            return;
        }

        SelectedStationPanel.IsVisible = true;
        SelectedStationNameText.Text = station.Name;
        var addr = string.IsNullOrWhiteSpace(station.Address) ? "Keine Adresse in OSM" : station.Address;
        SelectedStationMetaText.Text =
            $"{station.CategoryLabel} · {addr}\n{station.Lat.ToString("F5", De)}° N, {station.Lon.ToString("F5", De)}° O · {station.OsmId}";
    }

    private void UpdateRouteSummaryCard()
    {
        var station = _stations.FirstOrDefault(s => s.Id == _selectedStationId);
        if (_routeRaw is null || station is null)
        {
            RouteSummaryCard.IsVisible = false;
            return;
        }

        var estimate = GisMath.ComputeResponseEstimate(
            _routeRaw.DistanceMeters,
            _routeRaw.DurationSeconds,
            station.IsVolunteer,
            FfDelayCheck.IsChecked == true,
            EmergencyRightsCheck.IsChecked == true,
            _routeRaw.IsRoadRoute);

        RouteSummaryCard.IsVisible = true;
        RouteStationLabel.Text = $"Ab: {station.Name}";
        RouteTotalTimeText.Text = GisMath.FormatDurationDE(estimate.TotalArrivalSec);

        var ok = estimate.WithinEightMin;
        RouteHilfsfristText.Text = ok ? "≤ 8 Min. OK" : "> 8 Min.";
        SetStatusClass(RouteHilfsfristBadge, ok ? "ok" : "danger");
        SetStatusClass(RouteHilfsfristText, ok ? "ok" : "danger");

        var distKm = (estimate.DistanceMeters / 1000.0).ToString("N2", De);
        var driveStr = GisMath.FormatDurationDE(estimate.AdjustedDriveSec);
        var delayStr = $"{estimate.DispatchDelaySec} s";
        var suffix = string.IsNullOrWhiteSpace(_routeNotice) ? "OSRM Straßenroute" : _routeNotice;
        RouteDetailText.Text = $"Strecke: {distKm} km · Fahrt: {driveStr} · Ausrücken: {delayStr}\nQuelle: {suffix}";
    }

    private void UpdateCoordsHud(LatLng? cursor)
    {
        var pt = cursor ?? new LatLng(MapCanvas.CenterLat, MapCanvas.CenterLon);
        CoordsHudText.Text =
            $"{pt.Lat.ToString("F5", De)}° N · {pt.Lon.ToString("F5", De)}° O · Z {MapCanvas.Zoom.ToString("F1", De)}";
    }

    // --- Karten-Events ---

    private void OnMapViewportChanged(double south, double west, double north, double east, double zoom)
    {
        UpdateCoordsHud(null);
        SaveCurrentState();
    }

    private void OnMapCursorMoved(LatLng? coords)
    {
        UpdateCoordsHud(coords);
    }

    private async void OnMapClicked(LatLng clicked)
    {
        if (_toolMode == GisToolMode.Draw)
        {
            _polygonRing.Add(clicked);
            RefreshAllUi();
            return;
        }

        if (_toolMode == GisToolMode.Route)
        {
            var startStation = _stations.FirstOrDefault(s => s.Id == _selectedStationId)
                ?? GetFilteredStations().FirstOrDefault();

            if (startStation is null)
            {
                StationsStatusText.Text = "Bitte zuerst Wachen laden oder eine Wache auswählen, um eine Route zu berechnen.";
                return;
            }

            _selectedStationId = startStation.Id;
            _routeTarget = clicked;
            await CalculateRouteAsync(startStation, clicked);
        }
    }

    private void OnMapVertexDragged(int index, LatLng nextPos)
    {
        if (index >= 0 && index < _polygonRing.Count)
        {
            _polygonRing[index] = nextPos;
            RefreshAllUi();
        }
    }

    private void OnMapVertexRemoved(int index)
    {
        if (index >= 0 && index < _polygonRing.Count && _polygonRing.Count > 3)
        {
            _polygonRing.RemoveAt(index);
            RefreshAllUi();
        }
    }

    private async void OnMapStationSelected(string stationId)
    {
        _selectedStationId = stationId;
        RefreshAllUi(saveState: false);

        if (_routeTarget is not null)
        {
            var st = _stations.FirstOrDefault(s => s.Id == stationId);
            if (st is not null)
            {
                await CalculateRouteAsync(st, _routeTarget.Value);
            }
        }
    }

    // --- UI-Aktionen ---

    private void OnStageClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || !int.TryParse(btn.Tag?.ToString(), out var nextStage))
            return;

        _stage = Math.Clamp(nextStage, 1, 7);
        RefreshAllUi();
    }

    private void OnToolModeClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn)
            return;

        _toolMode = btn.Tag?.ToString() switch
        {
            "draw" => GisToolMode.Draw,
            "route" => GisToolMode.Route,
            _ => GisToolMode.Inspect
        };

        RefreshAllUi(saveState: false);
    }

    private void OnGenerateStagePolygonClick(object? sender, RoutedEventArgs e)
    {
        var spec = GisMath.GetStageSpec(_stage);
        _polygonRing = GisMath.CreateStagePolygonRing(MapCanvas.CenterLat, MapCanvas.CenterLon, spec.RadiusKm);
        RefreshAllUi();
        RecenterOnPolygon();
    }

    private void OnUndoVertexClick(object? sender, RoutedEventArgs e)
    {
        if (_polygonRing.Count > 0)
        {
            _polygonRing.RemoveAt(_polygonRing.Count - 1);
            RefreshAllUi();
        }
    }

    private void OnClearPolygonClick(object? sender, RoutedEventArgs e)
    {
        _polygonRing.Clear();
        RefreshAllUi();
    }

    private void OnOptionChanged(object? sender, RoutedEventArgs e)
    {
        if (_isInitializing)
            return;

        RefreshAllUi();
    }

    private void OnOrgFilterClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn)
            return;

        _orgFilter = btn.Tag?.ToString() ?? "ALLE";
        RefreshAllUi(saveState: false);
    }

    private void OnStationFilterTextChanged(object? sender, TextChangedEventArgs e)
    {
        _stationFilterText = StationFilterBox.Text ?? string.Empty;
        RefreshAllUi(saveState: false);
    }

    private void OnStationListItemClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not string id)
            return;

        var st = _stations.FirstOrDefault(s => s.Id == id);
        if (st is null)
            return;

        _selectedStationId = st.Id;
        MapCanvas.SetView(st.Lat, st.Lon, Math.Max(MapCanvas.Zoom, 13.5), notify: true);
        RefreshAllUi(saveState: false);
    }

    private void OnActivateRouteFromStationClick(object? sender, RoutedEventArgs e)
    {
        _toolMode = GisToolMode.Route;
        RefreshAllUi(saveState: false);
    }

    private void OnClearRouteClick(object? sender, RoutedEventArgs e)
    {
        _routeTarget = null;
        _routeCoordinates = null;
        _routeRaw = null;
        _routeNotice = null;
        RefreshAllUi(saveState: false);
    }

    private void OnZoomInClick(object? sender, RoutedEventArgs e) => MapCanvas.ZoomBy(1.0);
    private void OnZoomOutClick(object? sender, RoutedEventArgs e) => MapCanvas.ZoomBy(-1.0);
    private void OnRecenterClick(object? sender, RoutedEventArgs e) => RecenterOnPolygon();

    private void RecenterOnPolygon()
    {
        if (_polygonRing.Count >= 3)
        {
            var south = _polygonRing.Min(p => p.Lat);
            var north = _polygonRing.Max(p => p.Lat);
            var west = _polygonRing.Min(p => p.Lon);
            var east = _polygonRing.Max(p => p.Lon);
            MapCanvas.FitBounds(south, west, north, east);
        }
    }

    // --- Ortsuche (Nominatim + Cache) ---

    private async void OnPlaceSearchKeyDown(object? sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter)
        {
            await RunPlaceSearchAsync();
        }
    }

    private async void OnPlaceSearchClick(object? sender, RoutedEventArgs e)
    {
        await RunPlaceSearchAsync();
    }

    private async Task RunPlaceSearchAsync()
    {
        var query = (PlaceSearchBox.Text ?? string.Empty).Trim();
        if (query.Length < 2)
        {
            SearchStatusText.Text = "Bitte mindestens 2 Zeichen eingeben.";
            SearchStatusText.IsVisible = true;
            return;
        }

        _searchCts?.Cancel();
        _searchCts?.Dispose();
        _searchCts = new CancellationTokenSource();

        PlaceSearchButton.IsEnabled = false;
        SearchStatusText.Text = "Suche Ort...";
        SearchStatusText.IsVisible = true;
        SearchResultsPanel.IsVisible = false;

        try
        {
            var (results, error, fromCache) = await GisOnlineService.SearchPlacesAsync(query, includePolygon: true, _searchCts.Token);
            if (!string.IsNullOrWhiteSpace(error))
            {
                SearchStatusText.Text = error;
                return;
            }

            if (results.Count == 0)
            {
                SearchStatusText.Text = "Kein passender Ort gefunden.";
                return;
            }

            SearchResultsStack.Children.Clear();
            foreach (var place in results)
            {
                var item = new Button
                {
                    Tag = place,
                    Content = new TextBlock
                    {
                        Text = place.DisplayName,
                        FontSize = 11.5,
                        TextTrimming = TextTrimming.CharacterEllipsis
                    }
                };
                item.Classes.Add("gis-station-item");
                item.Click += OnSelectSearchResultClick;
                SearchResultsStack.Children.Add(item);
            }

            SearchResultsPanel.IsVisible = true;
            SearchStatusText.Text = fromCache
                ? $"{results.Count} Treffer (lokaler Cache)"
                : $"{results.Count} Treffer gefunden";
        }
        catch (OperationCanceledException)
        {
            // Neue Suche gestartet
        }
        finally
        {
            PlaceSearchButton.IsEnabled = true;
        }
    }

    private async void OnSelectSearchResultClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not GeocodeResult place)
            return;

        SearchResultsPanel.IsVisible = false;
        SearchStatusText.IsVisible = false;

        _regionName = place.ShortName;
        var spec = GisMath.GetStageSpec(_stage);
        _polygonRing = GisMath.CreateStagePolygonRing(place.Lat, place.Lon, spec.RadiusKm);

        if (place.BoundaryRing is { Count: >= 3 })
        {
            _availableBoundaryRing = place.BoundaryRing;
            _availableBoundaryName = place.ShortName;
            ApplyBoundaryButton.Content = $"OSM-Grenze „{place.ShortName}“ übernehmen";
            ApplyBoundaryButton.IsVisible = true;
        }
        else
        {
            _availableBoundaryRing = null;
            _availableBoundaryName = null;
            ApplyBoundaryButton.IsVisible = false;
        }

        if (place.BoundingBox is { Length: 4 } bb)
        {
            MapCanvas.FitBounds(bb[0], bb[1], bb[2], bb[3]);
        }
        else
        {
            MapCanvas.SetView(place.Lat, place.Lon, 12.2, notify: true);
        }

        RefreshAllUi();

        if (OfflineOnlyCheck.IsChecked != true)
        {
            await FetchStationsForCurrentBoundsAsync();
        }
    }

    private void OnApplyOsmBoundaryClick(object? sender, RoutedEventArgs e)
    {
        if (_availableBoundaryRing is not { Count: >= 3 })
            return;

        _polygonRing = new List<LatLng>(_availableBoundaryRing);
        if (!string.IsNullOrWhiteSpace(_availableBoundaryName))
        {
            _regionName = _availableBoundaryName;
        }

        RefreshAllUi();
        RecenterOnPolygon();
    }

    // --- OSM-Wachen laden ---

    private async void OnLoadStationsClick(object? sender, RoutedEventArgs e)
    {
        await FetchStationsForCurrentBoundsAsync();
    }

    private async Task FetchStationsForCurrentBoundsAsync()
    {
        _stationsCts?.Cancel();
        _stationsCts?.Dispose();
        _stationsCts = new CancellationTokenSource();

        var (south, west, north, east) = MapCanvas.GetCurrentBounds();
        LoadStationsButton.IsEnabled = false;
        StationsStatusText.Text = "Lade reale OSM-Wachen im Ausschnitt...";

        try
        {
            var (stations, source, error, fromCache) = await GisOnlineService.FetchStationsAsync(
                south, west, north, east, _stationsCts.Token);

            if (!string.IsNullOrWhiteSpace(error))
            {
                StationsStatusText.Text = error;
                return;
            }

            _stations = stations;
            if (_selectedStationId is not null && !_stations.Any(s => s.Id == _selectedStationId))
            {
                _selectedStationId = null;
            }

            StationsStatusText.Text = fromCache
                ? $"{stations.Count} Wachen aus lokalem Cache geladen."
                : $"{stations.Count} Wachen über {source} geladen & lokal gecacht.";

            RefreshAllUi();
        }
        catch (OperationCanceledException)
        {
            // Neue Abfrage gestartet
        }
        finally
        {
            LoadStationsButton.IsEnabled = true;
        }
    }

    // --- Routenberechnung (OSRM + Offline-Fallback) ---

    private async Task CalculateRouteAsync(RealOsmStation fromStation, LatLng target)
    {
        _routeCts?.Cancel();
        _routeCts?.Dispose();
        _routeCts = new CancellationTokenSource();

        RouteSummaryCard.IsVisible = true;
        RouteStationLabel.Text = $"Berechne Route ab {fromStation.Name}...";

        try
        {
            if (OfflineOnlyCheck.IsChecked == true)
            {
                var airKm = GisMath.ComputeHaversineDistanceKm(new LatLng(fromStation.Lat, fromStation.Lon), target);
                var estM = Math.Max(50, (int)Math.Round(airKm * 1000.0 * 1.28));
                var estSec = Math.Max(15, (int)Math.Round(estM / 13.5));

                _routeRaw = new RoadRouteResult
                {
                    DistanceMeters = estM,
                    DurationSeconds = estSec,
                    Coordinates = new List<LatLng> { new(fromStation.Lat, fromStation.Lon), target },
                    IsRoadRoute = false
                };
                _routeCoordinates = _routeRaw.Coordinates;
                _routeNotice = "Offline-Modus (Luftlinie × 1,28)";
            }
            else
            {
                var (route, notice) = await GisOnlineService.FetchRoadRouteAsync(
                    new LatLng(fromStation.Lat, fromStation.Lon),
                    target,
                    _routeCts.Token);

                _routeRaw = route;
                _routeCoordinates = route.Coordinates;
                _routeNotice = notice;
            }

            RefreshAllUi(saveState: false);
        }
        catch (OperationCanceledException)
        {
            // Neue Routenanfrage gestartet
        }
    }

    // --- Kopieren & GeoJSON-Export ---

    private async void OnCopyReportClick(object? sender, RoutedEventArgs e)
    {
        var station = _stations.FirstOrDefault(s => s.Id == _selectedStationId);
        if (station is null)
            return;

        var report = GisMath.BuildSupportReportText(station);
        var topLevel = TopLevel.GetTopLevel(this);
        if (topLevel?.Clipboard is not null)
        {
            await topLevel.Clipboard.SetTextAsync(report);
            CopyReportButton.Content = "Kopiert ✓";
            await Task.Delay(1400);
            CopyReportButton.Content = "OSM-Meldung kopieren";
        }
    }

    private async void OnExportGeoJsonClick(object? sender, RoutedEventArgs e)
    {
        var topLevel = TopLevel.GetTopLevel(this);
        if (topLevel?.StorageProvider is null)
            return;

        var spec = GisMath.GetStageSpec(_stage);
        var areaKm2 = GisMath.ComputeSphericalPolygonAreaKm2(_polygonRing);
        var budget = GisMath.ComputeBudget(areaKm2, spec);
        var geoJson = GisMath.BuildWorkspaceGeoJson(
            _polygonRing,
            _stations,
            _stage,
            budget.AreaKm2,
            budget.RatioPercent,
            _regionName);

        var slug = new string(_regionName.ToLowerInvariant().Select(c => char.IsLetterOrDigit(c) ? c : '-').ToArray()).Trim('-');
        if (string.IsNullOrWhiteSpace(slug))
            slug = "region";

        var file = await topLevel.StorageProvider.SaveFilePickerAsync(new FilePickerSaveOptions
        {
            Title = "CADKit GIS-Workspace als GeoJSON speichern",
            SuggestedFileName = $"cadkit-gis-{slug}.geojson",
            DefaultExtension = "geojson",
            FileTypeChoices = new[]
            {
                new FilePickerFileType("GeoJSON") { Patterns = new[] { "*.geojson", "*.json" } }
            }
        });

        if (file is null)
            return;

        await using var stream = await file.OpenWriteAsync();
        await using var writer = new StreamWriter(stream, new UTF8Encoding(false));
        await writer.WriteAsync(geoJson);
    }
}