using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using Avalonia;
using CADKit.Desktop.Models;

namespace CADKit.Desktop.Services;

public static class GisMath
{
    private const double EarthRadiusM = 6378137.0;
    private const double DegToRad = Math.PI / 180.0;
    private const double MaxMercatorLat = 85.05112878;

    public static readonly IReadOnlyList<PolygonStageSpec> PolygonStages = new[]
    {
        CreateStageSpec(1, 5.0),
        CreateStageSpec(2, 10.0),
        CreateStageSpec(3, 15.0),
        CreateStageSpec(4, 20.0),
        CreateStageSpec(5, 25.0),
        CreateStageSpec(6, 30.0),
        CreateStageSpec(7, 35.0)
    };

    private static PolygonStageSpec CreateStageSpec(int stage, double radiusKm)
    {
        var maxArea = Math.Round(Math.PI * radiusKm * radiusKm, 2);
        var min90 = Math.Round(maxArea * 0.9, 2);
        return new PolygonStageSpec(stage, radiusKm, maxArea, min90);
    }

    public static PolygonStageSpec GetStageSpec(int stage)
    {
        var clamped = Math.Clamp(stage, 1, PolygonStages.Count);
        return PolygonStages[clamped - 1];
    }

    public static PolygonBudget ComputeBudget(double areaKm2, PolygonStageSpec spec)
    {
        var ratio = spec.MaxAreaKm2 > 0
            ? Math.Round((areaKm2 / spec.MaxAreaKm2) * 100.0, 1)
            : 0.0;

        var status = ratio > 100.0
            ? "over"
            : ratio >= 90.0
                ? "ok"
                : "below";

        return new PolygonBudget(areaKm2, spec.MaxAreaKm2, spec.Min90AreaKm2, ratio, status);
    }

    /// <summary>
    /// Berechnet die sphärische geodätische Fläche in km² (Chamberlain &amp; Duquette).
    /// </summary>
    public static double ComputeSphericalPolygonAreaKm2(IReadOnlyList<LatLng> ring)
    {
        if (ring.Count < 3)
            return 0.0;

        var pts = new List<LatLng>(ring);
        if (pts[0] != pts[^1])
        {
            pts.Add(pts[0]);
        }

        var total = 0.0;
        var len = pts.Count - 1;
        for (var i = 0; i < len; i++)
        {
            var p1 = pts[i];
            var p2 = pts[(i + 1) % len];
            var p3 = pts[(i + 2) % len];

            var lon1 = p1.Lon * DegToRad;
            var lon3 = p3.Lon * DegToRad;
            var lat2 = p2.Lat * DegToRad;

            total += (lon3 - lon1) * Math.Sin(lat2);
        }

        var areaM2 = Math.Abs((total * EarthRadiusM * EarthRadiusM) / 2.0);
        return Math.Round(areaM2 / 1_000_000.0, 2);
    }

    /// <summary>
    /// Berechnet die Großkreis-Entfernung (Haversine) in km zwischen zwei WGS84-Punkten.
    /// </summary>
    public static double ComputeHaversineDistanceKm(LatLng a, LatLng b)
    {
        var dLat = (b.Lat - a.Lat) * DegToRad;
        var dLon = (b.Lon - a.Lon) * DegToRad;
        var lat1 = a.Lat * DegToRad;
        var lat2 = b.Lat * DegToRad;

        var sinDLat = Math.Sin(dLat / 2.0);
        var sinDLon = Math.Sin(dLon / 2.0);
        var h = (sinDLat * sinDLat) + (Math.Cos(lat1) * Math.Cos(lat2) * sinDLon * sinDLon);
        return (2.0 * EarthRadiusM * Math.Asin(Math.Min(1.0, Math.Sqrt(h)))) / 1000.0;
    }

    public static LatLng? ComputePolygonCentroid(IReadOnlyList<LatLng> ring)
    {
        if (ring.Count == 0)
            return null;

        var sumLat = 0.0;
        var sumLon = 0.0;
        foreach (var pt in ring)
        {
            sumLat += pt.Lat;
            sumLon += pt.Lon;
        }

        return new LatLng(sumLat / ring.Count, sumLon / ring.Count);
    }

    /// <summary>
    /// Erzeugt ein reguläres geodätisches Polygon passend zur Rescue-Operator-Stufe (98,5 % des Zielradius).
    /// </summary>
    public static List<LatLng> CreateStagePolygonRing(
        double centerLat,
        double centerLon,
        double radiusKm,
        int sides = 12,
        double scaleFactor = 0.985)
    {
        var safeSides = Math.Clamp(sides, 4, 64);
        var effectiveRadiusM = Math.Max(200.0, radiusKm * 1000.0 * scaleFactor);
        var angularDistance = effectiveRadiusM / EarthRadiusM;
        var lat1 = centerLat * DegToRad;
        var lon1 = centerLon * DegToRad;

        var ring = new List<LatLng>(safeSides);
        for (var i = 0; i < safeSides; i++)
        {
            var bearing = (i / (double)safeSides) * Math.PI * 2.0;
            var lat2 = Math.Asin(
                (Math.Sin(lat1) * Math.Cos(angularDistance)) +
                (Math.Cos(lat1) * Math.Sin(angularDistance) * Math.Cos(bearing)));

            var lon2 = lon1 + Math.Atan2(
                Math.Sin(bearing) * Math.Sin(angularDistance) * Math.Cos(lat1),
                Math.Cos(angularDistance) - (Math.Sin(lat1) * Math.Sin(lat2)));

            ring.Add(new LatLng(
                Math.Round(lat2 / DegToRad, 6),
                Math.Round(lon2 / DegToRad, 6)));
        }

        return ring;
    }

    /// <summary>
    /// Extrahiert und vereinfacht den größten Außenring aus einem Nominatim GeoJSON Polygon/MultiPolygon.
    /// </summary>
    public static List<LatLng>? ExtractEditableRingFromGeoJson(JsonElement geojson, int maxVertices = 36)
    {
        if (geojson.ValueKind != JsonValueKind.Object)
            return null;

        if (!geojson.TryGetProperty("type", out var typeProp) ||
            !geojson.TryGetProperty("coordinates", out var coordsProp) ||
            coordsProp.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        var typeName = typeProp.GetString();
        JsonElement? bestRing = null;

        if (string.Equals(typeName, "Polygon", StringComparison.OrdinalIgnoreCase))
        {
            if (coordsProp.GetArrayLength() > 0 && coordsProp[0].ValueKind == JsonValueKind.Array)
            {
                bestRing = coordsProp[0];
            }
        }
        else if (string.Equals(typeName, "MultiPolygon", StringComparison.OrdinalIgnoreCase))
        {
            var bestLen = 0;
            foreach (var poly in coordsProp.EnumerateArray())
            {
                if (poly.ValueKind == JsonValueKind.Array && poly.GetArrayLength() > 0)
                {
                    var outer = poly[0];
                    if (outer.ValueKind == JsonValueKind.Array && outer.GetArrayLength() > bestLen)
                    {
                        bestLen = outer.GetArrayLength();
                        bestRing = outer;
                    }
                }
            }
        }

        if (bestRing is null || bestRing.Value.GetArrayLength() < 4)
            return null;

        var parsed = new List<LatLng>();
        foreach (var pt in bestRing.Value.EnumerateArray())
        {
            if (pt.ValueKind == JsonValueKind.Array && pt.GetArrayLength() >= 2)
            {
                var lon = pt[0].GetDouble();
                var lat = pt[1].GetDouble();
                if (double.IsFinite(lat) && double.IsFinite(lon))
                {
                    parsed.Add(new LatLng(Math.Round(lat, 6), Math.Round(lon, 6)));
                }
            }
        }

        if (parsed.Count < 4)
            return null;

        if (parsed[0] == parsed[^1])
        {
            parsed.RemoveAt(parsed.Count - 1);
        }

        if (parsed.Count <= maxVertices)
            return parsed;

        var step = parsed.Count / (double)maxVertices;
        var simplified = new List<LatLng>(maxVertices);
        for (var i = 0; i < maxVertices; i++)
        {
            simplified.Add(parsed[(int)Math.Floor(i * step)]);
        }

        return simplified;
    }

    public static double ComputeIsochroneRadiusMeters(
        bool isVolunteer,
        bool includeFfDelay,
        bool emergencyRights)
    {
        var dispatchDelay = isVolunteer && includeFfDelay ? 210.0 : 45.0;
        var availableDriveSec = Math.Max(60.0, 480.0 - dispatchDelay);
        var speedMetersPerSec = emergencyRights ? 15.8 : 12.8;
        return Math.Round((availableDriveSec * speedMetersPerSec) / 1.32);
    }

    public static RouteEstimate ComputeResponseEstimate(
        double distanceMeters,
        double baseDriveSec,
        bool isVolunteer,
        bool includeFfDelay,
        bool emergencyRights,
        bool isRoadRoute)
    {
        var safeDist = Math.Max(0.0, distanceMeters);
        var safeDrive = Math.Max(0.0, baseDriveSec);
        var adjustedDriveSec = (int)Math.Round(emergencyRights ? safeDrive * 0.8 : safeDrive);
        var dispatchDelaySec = isVolunteer && includeFfDelay ? 210 : 45;
        var totalArrivalSec = adjustedDriveSec + dispatchDelaySec;

        return new RouteEstimate(
            (int)Math.Round(safeDist),
            (int)Math.Round(safeDrive),
            adjustedDriveSec,
            dispatchDelaySec,
            totalArrivalSec,
            totalArrivalSec <= 480,
            isRoadRoute);
    }

    public static string FormatDurationDE(double seconds)
    {
        var total = Math.Max(0, (int)Math.Round(seconds));
        var mins = total / 60;
        var secs = total % 60;
        return $"{mins}:{secs:D2}\u00A0Min.";
    }

    public static string BuildSupportReportText(RealOsmStation station)
    {
        var de = CultureInfo.GetCultureInfo("de-DE");
        var lines = new List<string>
        {
            "OSM-Standortmeldung (CADKit Map)",
            $"Wache: {station.Name}",
            $"Organisation: {station.Org} ({station.CategoryLabel})"
        };

        if (!string.IsNullOrWhiteSpace(station.Address))
        {
            lines.Add($"Adresse: {station.Address}");
        }

        lines.Add($"Koordinaten: {station.Lat.ToString("F5", de)}° N, {station.Lon.ToString("F5", de)}° O");
        lines.Add($"OSM-Referenz: {station.OsmId} ({station.OsmUrl})");
        lines.Add("Quelle: Reale Geodaten gemäß © OpenStreetMap-Mitwirkende (ODbL 1.0).");
        return string.Join(Environment.NewLine, lines);
    }

    public static string BuildWorkspaceGeoJson(
        IReadOnlyList<LatLng> polygonRing,
        IReadOnlyList<RealOsmStation> stations,
        int stage,
        double areaKm2,
        double ratioPercent,
        string regionName)
    {
        var features = new List<object>();

        if (polygonRing.Count >= 3)
        {
            var closed = new List<double[]>(polygonRing.Count + 1);
            foreach (var pt in polygonRing)
            {
                closed.Add(new[] { pt.Lon, pt.Lat });
            }
            closed.Add(new[] { polygonRing[0].Lon, polygonRing[0].Lat });

            features.Add(new
            {
                type = "Feature",
                properties = new
                {
                    kind = "dispatch_area_polygon",
                    region = regionName,
                    stage,
                    areaKm2,
                    ratioPercent
                },
                geometry = new
                {
                    type = "Polygon",
                    coordinates = new[] { closed }
                }
            });
        }

        foreach (var s in stations)
        {
            features.Add(new
            {
                type = "Feature",
                properties = new
                {
                    kind = "osm_station",
                    name = s.Name,
                    org = s.Org.ToString(),
                    category = s.CategoryLabel,
                    isVolunteer = s.IsVolunteer,
                    address = s.Address,
                    osmId = s.OsmId,
                    osmUrl = s.OsmUrl
                },
                geometry = new
                {
                    type = "Point",
                    coordinates = new[] { s.Lon, s.Lat }
                }
            });
        }

        var doc = new
        {
            type = "FeatureCollection",
            metadata = new
            {
                generator = "CADKit Desktop Native GIS (OpenStreetMap ODbL 1.0)",
                exportedAt = DateTime.UtcNow.ToString("O"),
                regionName,
                stage,
                areaKm2,
                ratioPercent
            },
            features
        };

        return JsonSerializer.Serialize(doc, new JsonSerializerOptions { WriteIndented = true });
    }

    /// <summary>
    /// Web-Mercator-Projektion (256px-Kachelsystem) -> Welt-Pixelkoordinaten.
    /// </summary>
    public static Point LatLonToWorldPixel(double lat, double lon, double zoom)
    {
        var clampedLat = Math.Clamp(lat, -MaxMercatorLat, MaxMercatorLat);
        var worldSize = 256.0 * Math.Pow(2.0, zoom);
        var x = ((lon + 180.0) / 360.0) * worldSize;
        var sinLat = Math.Sin(clampedLat * DegToRad);
        var y = (0.5 - (Math.Log((1.0 + sinLat) / (1.0 - sinLat)) / (4.0 * Math.PI))) * worldSize;
        return new Point(x, y);
    }

    public static LatLng WorldPixelToLatLon(double px, double py, double zoom)
    {
        var worldSize = 256.0 * Math.Pow(2.0, zoom);
        var lon = ((px / worldSize) * 360.0) - 180.0;
        var n = Math.PI - ((2.0 * Math.PI * py) / worldSize);
        var lat = (180.0 / Math.PI) * Math.Atan(0.5 * (Math.Exp(n) - Math.Exp(-n)));
        return new LatLng(
            Math.Clamp(lat, -MaxMercatorLat, MaxMercatorLat),
            Math.Clamp(lon, -180.0, 180.0));
    }

    public static double MetersPerPixel(double lat, double zoom)
    {
        var clampedLat = Math.Clamp(lat, -MaxMercatorLat, MaxMercatorLat);
        return (156543.03392 * Math.Cos(clampedLat * DegToRad)) / Math.Pow(2.0, zoom);
    }

    public static List<RealOsmStation> DeduplicateAndSortStations(
        List<RealOsmStation> raw,
        double centerLat,
        double centerLon)
    {
        static int Score(RealOsmStation s) =>
            (s.Name.EndsWith("(OSM)", StringComparison.Ordinal) ? 0 : 4) +
            (!string.IsNullOrWhiteSpace(s.Address) ? 2 : 0) +
            (s.OsmType == "way" ? 1 : 0);

        raw.Sort((a, b) => Score(b).CompareTo(Score(a)));

        var deduped = new List<RealOsmStation>();
        foreach (var candidate in raw)
        {
            var isDuplicate = deduped.Any(existing =>
                existing.Org == candidate.Org &&
                ComputeHaversineDistanceKm(
                    new LatLng(existing.Lat, existing.Lon),
                    new LatLng(candidate.Lat, candidate.Lon)) < 0.065);

            if (!isDuplicate)
            {
                deduped.Add(candidate);
            }
        }

        var center = new LatLng(centerLat, centerLon);
        return deduped
            .OrderBy(s => ComputeHaversineDistanceKm(center, new LatLng(s.Lat, s.Lon)))
            .ToList();
    }
}