using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using CADKit.Desktop.Models;

namespace CADKit.Desktop.Services;

public static class GisOnlineService
{
    private const string RescueOperatorUrl = "https://game.rescue-operator.com/";
    private const string NominatimUrl = "https://nominatim.openstreetmap.org/search";
    private const string OsrmBaseUrl = "https://router.project-osrm.org/route/v1/driving";

    private static readonly string[] OverpassEndpoints =
    {
        "https://overpass.openstreetmap.fr/api/interpreter",
        "https://overpass-api.de/api/interpreter"
    };

    private static readonly string[] OsmTileTemplates =
    {
        "https://tile.openstreetmap.org/{0}/{1}/{2}.png",
        "https://a.tile.openstreetmap.de/{0}/{1}/{2}.png"
    };

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        WriteIndented = true
    };

    private static readonly HttpClient Http = CreateHttpClient();

    // OSM Tile Usage Policy: max. 2 parallele Verbindungen, alles dauerhaft lokal cachen
    private static readonly SemaphoreSlim TileThrottle = new(2, 2);
    private static bool _legacyCacheCleaned;

    public static string AppDataDir { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "CADKit");

    private static string TileCacheDir => Path.Combine(AppDataDir, "cache", "tiles");
    private static string OsmTileCacheDir => Path.Combine(TileCacheDir, "osm");
    private static string DataCacheDir => Path.Combine(AppDataDir, "cache", "data");
    private static string StateFilePath => Path.Combine(AppDataDir, "gis-state.json");

    private static HttpClient CreateHttpClient()
    {
        var handler = new HttpClientHandler
        {
            AllowAutoRedirect = true,
            AutomaticDecompression = System.Net.DecompressionMethods.All
        };

        var client = new HttpClient(handler)
        {
            Timeout = TimeSpan.FromSeconds(12)
        };
        client.DefaultRequestHeaders.UserAgent.ParseAdd(
            "CADKit-Desktop/1.0 (+https://github.com/nbi-dev/CADKit-General.App)");
        return client;
    }

    private static void CleanupLegacyCartoCacheOnce()
    {
        if (_legacyCacheCleaned)
            return;

        _legacyCacheCleaned = true;
        foreach (var legacyFolder in new[] { "dark", "light" })
        {
            var path = Path.Combine(TileCacheDir, legacyFolder);
            try
            {
                if (Directory.Exists(path))
                {
                    Directory.Delete(path, recursive: true);
                }
            }
            catch
            {
                // Ignorieren, falls gerade gesperrt
            }
        }
    }

    /// <summary>
    /// Prüft aktiv, ob eine Internetverbindung besteht und game.rescue-operator.com ohne Server-/Cloudflare-Fehler erreichbar ist.
    /// </summary>
    public static async Task<(bool IsReachable, string StatusDetail)> CheckRescueOperatorAvailabilityAsync(
        CancellationToken ct = default)
    {
        using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
        linked.CancelAfter(TimeSpan.FromSeconds(5));

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, RescueOperatorUrl);
            req.Headers.Accept.ParseAdd("text/html,application/xhtml+xml");

            using var res = await Http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, linked.Token);
            var code = (int)res.StatusCode;

            // 5xx inklusive Cloudflare-Fehlercodes (520-530, 502, 503, 504) blockieren den Launcher
            if (code >= 500)
            {
                return (false, $"Rescue Operator Server meldet Fehler ({code})");
            }

            if (code >= 200 && code < 400)
            {
                return (true, "Rescue Operator erreichbar");
            }

            return (false, $"Rescue Operator nicht verfügbar (HTTP {code})");
        }
        catch (TaskCanceledException)
        {
            return (false, "Zeitüberschreitung – Server nicht erreichbar");
        }
        catch (HttpRequestException)
        {
            return (false, "Keine Internetverbindung oder Server offline");
        }
        catch
        {
            return (false, "Serverstatus konnte nicht geprüft werden");
        }
    }

    /// <summary>
    /// Lädt eine OSM-Kachel zuerst aus dem permanenten Disk-Cache, sonst keyfrei von OpenStreetMap.
    /// Die Dark-/Light-Einfärbung passiert anschließend 100 % nativ im Canvas (1 Download für beide Themes).
    /// </summary>
    public static async Task<byte[]?> GetTileBytesAsync(
        int z,
        int x,
        int y,
        bool offlineOnly,
        CancellationToken ct = default)
    {
        CleanupLegacyCartoCacheOnce();

        var tilePath = Path.Combine(
            OsmTileCacheDir,
            z.ToString(CultureInfo.InvariantCulture),
            x.ToString(CultureInfo.InvariantCulture),
            $"{y}.png");

        if (File.Exists(tilePath))
        {
            try
            {
                return await File.ReadAllBytesAsync(tilePath, ct);
            }
            catch
            {
                // Bei beschädigter Cache-Datei neu laden
            }
        }

        if (offlineOnly)
            return null;

        await TileThrottle.WaitAsync(ct);
        try
        {
            if (File.Exists(tilePath))
            {
                return await File.ReadAllBytesAsync(tilePath, ct);
            }

            foreach (var template in OsmTileTemplates)
            {
                try
                {
                    var url = string.Format(CultureInfo.InvariantCulture, template, z, x, y);
                    using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
                    linked.CancelAfter(TimeSpan.FromSeconds(7));

                    using var res = await Http.GetAsync(url, linked.Token);
                    if (!res.IsSuccessStatusCode)
                        continue;

                    var bytes = await res.Content.ReadAsByteArrayAsync(linked.Token);
                    if (bytes.Length < 100)
                        continue;

                    var dir = Path.GetDirectoryName(tilePath);
                    if (!string.IsNullOrEmpty(dir))
                    {
                        Directory.CreateDirectory(dir);
                    }

                    var tmpPath = tilePath + ".tmp";
                    await File.WriteAllBytesAsync(tmpPath, bytes, ct);
                    File.Move(tmpPath, tilePath, overwrite: true);
                    return bytes;
                }
                catch
                {
                    // Fallback-Tile-Server versuchen
                }
            }

            return null;
        }
        finally
        {
            TileThrottle.Release();
        }
    }

    public static async Task<(List<GeocodeResult> Results, string? Error, bool FromCache)> SearchPlacesAsync(
        string query,
        bool includePolygon = true,
        CancellationToken ct = default)
    {
        var clean = query.Trim();
        if (clean.Length < 2)
            return (new List<GeocodeResult>(), "Bitte mindestens 2 Zeichen eingeben.", false);

        var cachePath = GetCacheFilePath("geocode", $"{clean.ToLowerInvariant()}_{(includePolygon ? "poly" : "pt")}");
        if (TryReadFreshCache<List<GeocodeResult>>(cachePath, TimeSpan.FromDays(7), out var cached))
        {
            return (cached, null, true);
        }

        var url =
            $"{NominatimUrl}?q={Uri.EscapeDataString(clean)}&format=jsonv2&addressdetails=1&limit=6&accept-language=de" +
            (includePolygon ? "&polygon_geojson=1&polygon_threshold=0.002" : string.Empty);

        try
        {
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
            linked.CancelAfter(TimeSpan.FromSeconds(9));

            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.Accept.ParseAdd("application/json");

            using var res = await Http.SendAsync(req, linked.Token);
            if (!res.IsSuccessStatusCode)
            {
                return (new List<GeocodeResult>(), "Ortsuche (Nominatim) momentan ausgelastet.", false);
            }

            var json = await res.Content.ReadAsStringAsync(linked.Token);
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Array)
                return (new List<GeocodeResult>(), null, false);

            var results = new List<GeocodeResult>();
            foreach (var item in doc.RootElement.EnumerateArray())
            {
                if (!item.TryGetProperty("lat", out var latProp) ||
                    !item.TryGetProperty("lon", out var lonProp))
                    continue;

                if (!double.TryParse(latProp.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var lat) ||
                    !double.TryParse(lonProp.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var lon))
                    continue;

                var displayName = item.TryGetProperty("display_name", out var dn) ? dn.GetString() ?? clean : clean;
                var rawName = item.TryGetProperty("name", out var nm) ? nm.GetString() : null;
                var shortName = !string.IsNullOrWhiteSpace(rawName)
                    ? rawName.Trim()
                    : displayName.Split(',')[0].Trim();

                double[]? bbox = null;
                if (item.TryGetProperty("boundingbox", out var bb) && bb.ValueKind == JsonValueKind.Array && bb.GetArrayLength() == 4)
                {
                    if (double.TryParse(bb[0].GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var south) &&
                        double.TryParse(bb[1].GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var north) &&
                        double.TryParse(bb[2].GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var west) &&
                        double.TryParse(bb[3].GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var east))
                    {
                        bbox = new[] { south, west, north, east };
                    }
                }

                List<LatLng>? boundaryRing = null;
                if (includePolygon && item.TryGetProperty("geojson", out var geo))
                {
                    boundaryRing = GisMath.ExtractEditableRingFromGeoJson(geo, 36);
                }

                results.Add(new GeocodeResult
                {
                    PlaceId = item.TryGetProperty("place_id", out var pid) && pid.TryGetInt64(out var pVal) ? pVal : 0,
                    DisplayName = displayName,
                    ShortName = shortName,
                    Lat = Math.Round(lat, 6),
                    Lon = Math.Round(lon, 6),
                    BoundingBox = bbox,
                    BoundaryRing = boundaryRing,
                    OsmType = item.TryGetProperty("osm_type", out var ot) ? ot.GetString() : null,
                    OsmId = item.TryGetProperty("osm_id", out var oi) && oi.TryGetInt64(out var oVal) ? oVal : null
                });
            }

            WriteCache(cachePath, results);
            return (results, null, false);
        }
        catch
        {
            return (new List<GeocodeResult>(), "Offline oder Ortsuche nicht erreichbar.", false);
        }
    }

    public static async Task<(List<RealOsmStation> Stations, string Source, string? Error, bool FromCache)> FetchStationsAsync(
        double south,
        double west,
        double north,
        double east,
        CancellationToken ct = default)
    {
        if (south >= north || west >= east)
            return (new List<RealOsmStation>(), string.Empty, "Ungültiger Kartenausschnitt.", false);

        if ((north - south) > 0.85 || (east - west) > 1.35)
        {
            return (new List<RealOsmStation>(), string.Empty, "Kartenausschnitt zu groß – bitte näher heranzoomen.", false);
        }

        var s = south.ToString("F3", CultureInfo.InvariantCulture);
        var w = west.ToString("F3", CultureInfo.InvariantCulture);
        var n = north.ToString("F3", CultureInfo.InvariantCulture);
        var e = east.ToString("F3", CultureInfo.InvariantCulture);
        var bbox = $"{s},{w},{n},{e}";

        var cachePath = GetCacheFilePath("stations", bbox);
        if (TryReadFreshCache<List<RealOsmStation>>(cachePath, TimeSpan.FromHours(24), out var cached))
        {
            return (cached, "Lokaler Cache", null, true);
        }

        var query = $"[out:json][timeout:10];(nwr[\"amenity\"=\"fire_station\"]({bbox});nwr[\"amenity\"=\"police\"]({bbox});nwr[\"amenity\"=\"hospital\"]({bbox});nwr[\"emergency\"=\"ambulance_station\"]({bbox}););out center qt 160;";
        var centerLat = (south + north) / 2.0;
        var centerLon = (west + east) / 2.0;

        foreach (var endpoint in OverpassEndpoints)
        {
            try
            {
                using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
                linked.CancelAfter(TimeSpan.FromSeconds(8));

                using var content = new FormUrlEncodedContent(new[]
                {
                    new KeyValuePair<string, string>("data", query)
                });

                using var res = await Http.PostAsync(endpoint, content, linked.Token);
                if (!res.IsSuccessStatusCode)
                    continue;

                var json = await res.Content.ReadAsStringAsync(linked.Token);
                using var doc = JsonDocument.Parse(json);
                if (!doc.RootElement.TryGetProperty("elements", out var elements) ||
                    elements.ValueKind != JsonValueKind.Array)
                    continue;

                var parsed = ParseOverpassElements(elements);
                var deduped = GisMath.DeduplicateAndSortStations(parsed, centerLat, centerLon);
                WriteCache(cachePath, deduped);

                var host = new Uri(endpoint).Host;
                return (deduped, host, null, false);
            }
            catch
            {
                // Nächsten Overpass-Mirror probieren
            }
        }

        return (new List<RealOsmStation>(), string.Empty, "Offline oder Overpass-Server aktuell ausgelastet.", false);
    }

    public static async Task<(RoadRouteResult Route, string? InfoNotice)> FetchRoadRouteAsync(
        LatLng from,
        LatLng to,
        CancellationToken ct = default)
    {
        var coords = string.Format(
            CultureInfo.InvariantCulture,
            "{0:F6},{1:F6};{2:F6},{3:F6}",
            from.Lon, from.Lat, to.Lon, to.Lat);

        var url = $"{OsrmBaseUrl}/{coords}?overview=full&geometries=geojson";

        try
        {
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct);
            linked.CancelAfter(TimeSpan.FromSeconds(7));

            using var res = await Http.GetAsync(url, linked.Token);
            if (res.IsSuccessStatusCode)
            {
                var json = await res.Content.ReadAsStringAsync(linked.Token);
                using var doc = JsonDocument.Parse(json);

                if (doc.RootElement.TryGetProperty("code", out var codeProp) &&
                    string.Equals(codeProp.GetString(), "Ok", StringComparison.OrdinalIgnoreCase) &&
                    doc.RootElement.TryGetProperty("routes", out var routesProp) &&
                    routesProp.ValueKind == JsonValueKind.Array &&
                    routesProp.GetArrayLength() > 0)
                {
                    var route = routesProp[0];
                    var distance = route.GetProperty("distance").GetDouble();
                    var duration = route.GetProperty("duration").GetDouble();
                    var line = new List<LatLng>();

                    if (route.TryGetProperty("geometry", out var geom) &&
                        geom.TryGetProperty("coordinates", out var coordArr) &&
                        coordArr.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var pt in coordArr.EnumerateArray())
                        {
                            if (pt.GetArrayLength() >= 2)
                            {
                                line.Add(new LatLng(
                                    Math.Round(pt[1].GetDouble(), 6),
                                    Math.Round(pt[0].GetDouble(), 6)));
                            }
                        }
                    }

                    if (line.Count >= 2)
                    {
                        return (new RoadRouteResult
                        {
                            DistanceMeters = (int)Math.Round(distance),
                            DurationSeconds = (int)Math.Round(duration),
                            Coordinates = line,
                            IsRoadRoute = true
                        }, null);
                    }
                }
            }
        }
        catch
        {
            // Offline-Fallback greift direkt unten
        }

        var airKm = GisMath.ComputeHaversineDistanceKm(from, to);
        var estMeters = Math.Max(50, (int)Math.Round(airKm * 1000.0 * 1.28));
        var estDriveSec = Math.Max(15, (int)Math.Round(estMeters / 13.5));

        return (new RoadRouteResult
        {
            DistanceMeters = estMeters,
            DurationSeconds = estDriveSec,
            Coordinates = new List<LatLng> { from, to },
            IsRoadRoute = false
        }, "Offline-Schätzung (Luftlinie × 1,28)");
    }

    public static void SaveMapState(GisMapStateSnapshot state)
    {
        try
        {
            Directory.CreateDirectory(AppDataDir);
            var json = JsonSerializer.Serialize(state, JsonOptions);
            var tmp = StateFilePath + ".tmp";
            File.WriteAllText(tmp, json, Encoding.UTF8);
            File.Move(tmp, StateFilePath, overwrite: true);
        }
        catch
        {
            // Persistenzfehler dürfen UI nicht blockieren
        }
    }

    public static GisMapStateSnapshot LoadMapState()
    {
        try
        {
            if (File.Exists(StateFilePath))
            {
                var json = File.ReadAllText(StateFilePath, Encoding.UTF8);
                var loaded = JsonSerializer.Deserialize<GisMapStateSnapshot>(json, JsonOptions);
                if (loaded is not null)
                    return loaded;
            }
        }
        catch
        {
            // Fallback auf Standardwerte
        }

        var defaultSpec = GisMath.GetStageSpec(1);
        return new GisMapStateSnapshot
        {
            RegionName = "Berlin Mitte",
            CenterLat = 52.5200,
            CenterLon = 13.4050,
            Zoom = 12.0,
            Stage = 1,
            PolygonRing = GisMath.CreateStagePolygonRing(52.5200, 13.4050, defaultSpec.RadiusKm)
        };
    }

    private static List<RealOsmStation> ParseOverpassElements(JsonElement elements)
    {
        var raw = new List<RealOsmStation>();

        foreach (var el in elements.EnumerateArray())
        {
            double lat;
            double lon;

            if (el.TryGetProperty("lat", out var latEl) && el.TryGetProperty("lon", out var lonEl))
            {
                lat = latEl.GetDouble();
                lon = lonEl.GetDouble();
            }
            else if (el.TryGetProperty("center", out var centerEl) &&
                     centerEl.TryGetProperty("lat", out var cLat) &&
                     centerEl.TryGetProperty("lon", out var cLon))
            {
                lat = cLat.GetDouble();
                lon = cLon.GetDouble();
            }
            else
            {
                continue;
            }

            if (!double.IsFinite(lat) || !double.IsFinite(lon))
                continue;

            if (!el.TryGetProperty("tags", out var tags) || tags.ValueKind != JsonValueKind.Object)
                continue;

            var amenity = GetTag(tags, "amenity");
            var emergency = GetTag(tags, "emergency");

            OrganizationType? org = null;
            var categoryLabel = string.Empty;
            var isVolunteer = false;
            var responseDelaySec = 45;

            if (amenity == "fire_station")
            {
                org = OrganizationType.FW;
                var nameLower = GetTag(tags, "name").ToLowerInvariant();
                var operatorLower = GetTag(tags, "operator").ToLowerInvariant();
                var fireType = GetTag(tags, "fire_station:type").ToLowerInvariant();

                isVolunteer =
                    fireType == "volunteer" ||
                    nameLower.Contains("freiwillig") ||
                    nameLower.StartsWith("ff ") ||
                    nameLower.Contains(" ff ") ||
                    nameLower.Contains("löschzug") ||
                    nameLower.Contains("löschgruppe") ||
                    nameLower.Contains("ortsfeuerwehr") ||
                    operatorLower.Contains("freiwillig");

                categoryLabel = isVolunteer
                    ? "Freiwillige Feuerwehr"
                    : "Berufs- / Hauptamtliche FW";
                responseDelaySec = isVolunteer ? 210 : 45;
            }
            else if (emergency == "ambulance_station")
            {
                org = OrganizationType.RD;
                categoryLabel = "Rettungswache";
                responseDelaySec = 50;
            }
            else if (amenity == "hospital")
            {
                org = OrganizationType.RD;
                categoryLabel = "Klinik / Notaufnahme";
                responseDelaySec = 60;
            }
            else if (amenity == "police")
            {
                org = OrganizationType.POL;
                categoryLabel = "Polizeiwache";
                responseDelaySec = 35;
            }

            if (org is null)
                continue;

            var fallbackName = org.Value switch
            {
                OrganizationType.FW => "Feuerwache (OSM)",
                OrganizationType.POL => "Polizeiwache (OSM)",
                _ => amenity == "hospital" ? "Krankenhaus (OSM)" : "Rettungswache (OSM)"
            };

            var name = FirstNonEmpty(GetTag(tags, "name"), GetTag(tags, "short_name"), GetTag(tags, "operator"), fallbackName);

            var street = string.Join(" ", new[] { GetTag(tags, "addr:street"), GetTag(tags, "addr:housenumber") }.Where(x => !string.IsNullOrWhiteSpace(x)));
            var city = string.Join(" ", new[] { GetTag(tags, "addr:postcode"), FirstNonEmpty(GetTag(tags, "addr:city"), GetTag(tags, "addr:suburb")) }.Where(x => !string.IsNullOrWhiteSpace(x)));
            var address = string.Join(", ", new[] { street, city }.Where(x => !string.IsNullOrWhiteSpace(x)));

            var osmType = el.TryGetProperty("type", out var tProp) ? tProp.GetString() ?? "node" : "node";
            var osmNumId = el.TryGetProperty("id", out var idProp) && idProp.TryGetInt64(out var parsedId) ? parsedId : 0;
            var osmId = $"{osmType}/{osmNumId}";

            raw.Add(new RealOsmStation
            {
                Id = osmId,
                OsmType = osmType,
                OsmNumericId = osmNumId,
                OsmId = osmId,
                OsmUrl = $"https://www.openstreetmap.org/{osmType}/{osmNumId}",
                Name = name,
                Org = org.Value,
                CategoryLabel = categoryLabel,
                Operator = NullIfEmpty(GetTag(tags, "operator")),
                Address = NullIfEmpty(address),
                Lat = Math.Round(lat, 6),
                Lon = Math.Round(lon, 6),
                IsVolunteer = isVolunteer,
                ResponseDelaySec = responseDelaySec
            });
        }

        return raw;
    }

    private static string GetTag(JsonElement tags, string key) =>
        tags.TryGetProperty(key, out var prop) && prop.ValueKind == JsonValueKind.String
            ? (prop.GetString() ?? string.Empty).Trim()
            : string.Empty;

    private static string FirstNonEmpty(params string[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v)) ?? string.Empty;

    private static string? NullIfEmpty(string value) =>
        string.IsNullOrWhiteSpace(value) ? null : value;

    private static string GetCacheFilePath(string prefix, string key)
    {
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(key)))[..16];
        return Path.Combine(DataCacheDir, $"{prefix}_{hash}.json");
    }

    private static bool TryReadFreshCache<T>(string path, TimeSpan maxAge, out T value)
    {
        value = default!;
        try
        {
            if (!File.Exists(path))
                return false;

            var age = DateTime.UtcNow - File.GetLastWriteTimeUtc(path);
            if (age > maxAge)
                return false;

            var json = File.ReadAllText(path, Encoding.UTF8);
            var deserialized = JsonSerializer.Deserialize<T>(json, JsonOptions);
            if (deserialized is null)
                return false;

            value = deserialized;
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static void WriteCache<T>(string path, T payload)
    {
        try
        {
            Directory.CreateDirectory(DataCacheDir);
            var json = JsonSerializer.Serialize(payload, JsonOptions);
            var tmp = path + ".tmp";
            File.WriteAllText(tmp, json, Encoding.UTF8);
            File.Move(tmp, path, overwrite: true);
        }
        catch
        {
            // Cache-Fehler still ignorieren
        }
    }
}