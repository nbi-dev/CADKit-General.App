using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace CADKit.Desktop.Models;

public readonly record struct LatLng(double Lat, double Lon);

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum OrganizationType
{
    FW,
    RD,
    POL
}

public enum GisToolMode
{
    Inspect,
    Draw,
    Route
}

public sealed record PolygonStageSpec(
    int Stage,
    double RadiusKm,
    double MaxAreaKm2,
    double Min90AreaKm2);

public sealed record PolygonBudget(
    double AreaKm2,
    double MaxAreaKm2,
    double Min90AreaKm2,
    double RatioPercent,
    string Status);

public sealed class RealOsmStation
{
    public string Id { get; set; } = string.Empty;
    public string OsmType { get; set; } = "node";
    public long OsmNumericId { get; set; }
    public string OsmId { get; set; } = string.Empty;
    public string OsmUrl { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public OrganizationType Org { get; set; } = OrganizationType.FW;
    public string CategoryLabel { get; set; } = string.Empty;
    public string? Operator { get; set; }
    public string? Address { get; set; }
    public double Lat { get; set; }
    public double Lon { get; set; }
    public bool IsVolunteer { get; set; }
    public int ResponseDelaySec { get; set; } = 45;
}

public sealed class GeocodeResult
{
    public long PlaceId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string ShortName { get; set; } = string.Empty;
    public double Lat { get; set; }
    public double Lon { get; set; }
    public double[]? BoundingBox { get; set; } // [south, west, north, east]
    public List<LatLng>? BoundaryRing { get; set; }
    public string? OsmType { get; set; }
    public long? OsmId { get; set; }
}

public sealed record RouteEstimate(
    int DistanceMeters,
    int BaseDriveSec,
    int AdjustedDriveSec,
    int DispatchDelaySec,
    int TotalArrivalSec,
    bool WithinEightMin,
    bool IsRoadRoute);

public sealed class RoadRouteResult
{
    public int DistanceMeters { get; set; }
    public int DurationSeconds { get; set; }
    public List<LatLng> Coordinates { get; set; } = new();
    public bool IsRoadRoute { get; set; } = true;
}

public sealed class GisMapStateSnapshot
{
    public string RegionName { get; set; } = "Berlin Mitte";
    public double CenterLat { get; set; } = 52.5200;
    public double CenterLon { get; set; } = 13.4050;
    public double Zoom { get; set; } = 12.0;
    public int Stage { get; set; } = 1;
    public List<LatLng> PolygonRing { get; set; } = new();
    public List<RealOsmStation> CachedStations { get; set; } = new();
    public bool ShowIsochrone { get; set; } = true;
    public bool IncludeFfDelay { get; set; } = true;
    public bool EmergencyRights { get; set; } = true;
    public bool OfflineTilesOnly { get; set; }
}