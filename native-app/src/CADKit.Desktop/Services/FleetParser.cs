using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using CADKit.Desktop.Models;

namespace CADKit.Desktop.Services;

public static class FleetParser
{
    private static readonly Regex[] UiNoisePatterns =
    {
        new(@"^x\d+$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^©\s*OpenStreetMap", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^OpenStreetMap", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^©\s*CARTO$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Leitstelle\s+besetzen$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Feedback\s*Button$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^RescueOS$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Leitstellenübersicht$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Einsätze(?:\s*\(.*\))?$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Wachen(?:\s*\(\d+\))?$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Fahrzeuge(?:\s*\(.*\))?$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Dein\s+Geld$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Tägl\.?\s*Kosten$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Tägliche\s+Kosten$", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Wache,\s*Fahrzeug,\s*Rufzeichen", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Suche\s+nach\s+Wache", RegexOptions.Compiled | RegexOptions.IgnoreCase),
        new(@"^Alle$", RegexOptions.Compiled | RegexOptions.IgnoreCase)
    };

    private static readonly Regex FilterChipNoiseRegex = new(
        @"^(?:alle|verfügbar|im einsatz|nicht einsatzbereit|alle wachen|alle fahrzeuge|status\s*\d)$",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly Regex MoneyNumberRegex = new(
        @"(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)",
        RegexOptions.Compiled);

    private static readonly Regex GermanThousandsRegex = new(
        @"^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$",
        RegexOptions.Compiled);

    private static readonly Regex HeaderBoundaryRegex = new(
        @"^(?:RescueOS|Leitstellenübersicht|Wachen\s*\(\d+\)|Fahrzeuge\s*\(.+\)|Alle)$",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly Regex StationLevelPairRegex = new(
        @"^Level[\s\u00A0]+(\d+)$",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly Regex SingleDigitRegex = new(@"^[0-9]$", RegexOptions.Compiled);
    private static readonly Regex BosCodeRegex = new(@"(?:^|\s|\b)\d{1,3}/(\d{2})(?:[-/]\d{1,2})?(?=$|\s|[^0-9])", RegexOptions.Compiled);
    private static readonly Regex FlPrefixRegex = new(@"(?:^|\s)(?:fl|florian)\b", RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private sealed record VehiclePatternRule(string TypeCode, VehicleOrgId Org, Regex Regex);

    private static readonly VehiclePatternRule[] VehiclePatternRules =
    {
        // Rettungsdienst (zuerst, damit RTW/NEF auf Feuerwachen immer als RD klassifiziert werden)
        new("RTW", VehicleOrgId.rd, new Regex(@"RTW", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("NEF", VehicleOrgId.rd, new Regex(@"(?:^|[^a-zäöüß])NEF(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("KTW", VehicleOrgId.rd, new Regex(@"(?:^|[^a-zäöüß])KTW(?:[\s/-]*B)?(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("ITW", VehicleOrgId.rd, new Regex(@"(?:^|[^a-zäöüß])ITW(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("RTH", VehicleOrgId.rd, new Regex(@"(?:^|[^a-zäöüß])RTH(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("NAW", VehicleOrgId.rd, new Regex(@"(?:^|[^a-zäöüß])NAW(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GW-San", VehicleOrgId.rd, new Regex(@"(?:^|[^a-zäöüß])GW[\s/-]*San(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),

        // Feuerwehr
        new("HLF 20", VehicleOrgId.fw, new Regex(@"HLF[\s/-]*20(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("HLF 10", VehicleOrgId.fw, new Regex(@"HLF[\s/-]*10(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("HLF", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])HLF(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("TLF 4000", VehicleOrgId.fw, new Regex(@"TLF[\s/-]*4000(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("TLF 3000", VehicleOrgId.fw, new Regex(@"TLF[\s/-]*3000(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("TLF", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])TLF(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("LF 20", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])LF[\s/-]*20(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("LF 10", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])LF[\s/-]*10(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("LF", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])LF(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("DLK 23", VehicleOrgId.fw, new Regex(@"DLK[\s/-]*23(?:[\s/-]*12)?(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("DLK", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])DLK(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("ELW 2", VehicleOrgId.fw, new Regex(@"ELW[\s/-]*2(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("ELW 1", VehicleOrgId.fw, new Regex(@"ELW[\s/-]*1(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("ELW", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])ELW(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("SW 2000", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])SW[\s/-]*2000(?:[^0-9]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("SW", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])SW(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GW-G", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])GW[\s/-]*G(?:efahrgut)?(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GW-A", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])GW[\s/-]*A(?:temschutz)?(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GW-L", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])GW[\s/-]*L(?:[\s/-]*[12])?(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GW-M", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])GW[\s/-]*M(?:ess)?(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GW", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])GW(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("RW", VehicleOrgId.fw, new Regex(@"\bRW\b", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("MTW", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])MTW(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("KdoW", VehicleOrgId.fw, new Regex(@"(?:^|[^a-zäöüß])KdoW(?:[^a-zäöüß]|$)", RegexOptions.Compiled | RegexOptions.IgnoreCase)),

        // Polizei
        new("FuStW", VehicleOrgId.pol, new Regex(@"FuStW", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GruKw", VehicleOrgId.pol, new Regex(@"GruKw", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("GefKw", VehicleOrgId.pol, new Regex(@"GefKw", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("LeBefKw", VehicleOrgId.pol, new Regex(@"LeBefKw", RegexOptions.Compiled | RegexOptions.IgnoreCase)),
        new("Polizei / Streifenwagen", VehicleOrgId.pol, new Regex(@"polizei|\bpony\b", RegexOptions.Compiled | RegexOptions.IgnoreCase))
    };

    public static bool IsUiNoiseLine(string line)
    {
        var trimmed = line.Trim();
        if (string.IsNullOrEmpty(trimmed))
            return true;

        return UiNoisePatterns.Any(re => re.IsMatch(trimmed));
    }

    public static double? ParseGermanMoneyValue(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        var cleaned = raw.Replace('\u00A0', ' ').Replace('\u2212', '-').Trim();
        if (string.IsNullOrEmpty(cleaned))
            return null;

        var sign = cleaned.StartsWith('-') ? -1.0 : 1.0;
        var unsigned = Regex.Replace(cleaned, @"^[+-]\s*", string.Empty);

        var multiplier = 1.0;
        if (Regex.IsMatch(unsigned, @"\b(?:mrd|milliarde|milliarden)\b", RegexOptions.IgnoreCase))
            multiplier = 1_000_000_000.0;
        else if (Regex.IsMatch(unsigned, @"\b(?:mio|million|millionen)\b", RegexOptions.IgnoreCase))
            multiplier = 1_000_000.0;
        else if (Regex.IsMatch(unsigned, @"\b(?:tsd|tausend)\b|\bk\b", RegexOptions.IgnoreCase))
            multiplier = 1_000.0;

        var match = MoneyNumberRegex.Match(unsigned);
        if (!match.Success)
            return null;

        var numStr = match.Groups[1].Value;
        if (multiplier > 1.0)
        {
            if (numStr.Contains(','))
                numStr = numStr.Replace(".", string.Empty).Replace(',', '.');
        }
        else
        {
            if (GermanThousandsRegex.IsMatch(numStr))
                numStr = numStr.Replace(".", string.Empty).Replace(',', '.');
            else
                numStr = numStr.Replace(',', '.');
        }

        if (!double.TryParse(numStr, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsed) || !double.IsFinite(parsed))
            return null;

        return Math.Round(sign * parsed * multiplier, 2, MidpointRounding.AwayFromZero);
    }

    private static List<string> SplitNonEmptyLines(string? rawText)
    {
        if (string.IsNullOrWhiteSpace(rawText))
            return new List<string>();

        return rawText
            .Replace("\r\n", "\n")
            .Replace('\r', '\n')
            .Split('\n')
            .Select(l => l.Trim())
            .Where(l => l.Length > 0)
            .ToList();
    }

    public static FleetHeaderInfo ExtractHeaderInfo(string? rawText)
    {
        var lines = SplitNonEmptyLines(rawText);
        var info = new FleetHeaderInfo();
        if (lines.Count == 0)
            return info;

        var headerBoundary = lines.Count;
        for (var i = 0; i < lines.Count; i++)
        {
            if (HeaderBoundaryRegex.IsMatch(lines[i]))
            {
                headerBoundary = i;
                break;
            }
        }

        for (var i = 0; i < lines.Count; i++)
        {
            var line = lines[i];

            if (info.MoneyDisplay is null &&
                Regex.IsMatch(line, @"^Dein\s+Geld$", RegexOptions.IgnoreCase) &&
                i + 1 < lines.Count)
            {
                var candidate = lines[i + 1];
                if (!IsUiNoiseLine(candidate))
                {
                    info.MoneyDisplay = candidate;
                    info.MoneyEur = ParseGermanMoneyValue(candidate);
                }
            }

            if (info.DailyCostsDisplay is null &&
                Regex.IsMatch(line, @"^Tägl\.?\s*Kosten$|^Tägliche\s+Kosten$", RegexOptions.IgnoreCase) &&
                i + 1 < lines.Count)
            {
                var candidate = lines[i + 1];
                if (!IsUiNoiseLine(candidate))
                {
                    info.DailyCostsDisplay = candidate;
                    info.DailyCostsEur = ParseGermanMoneyValue(candidate);
                }
            }

            if (info.DispatchLevel is null && i < headerBoundary)
            {
                if (Regex.IsMatch(line, @"^Level$", RegexOptions.IgnoreCase) &&
                    i + 1 < lines.Count &&
                    int.TryParse(lines[i + 1], out var lvlNext))
                {
                    info.DispatchLevel = lvlNext;
                    info.DispatchLevelDisplay = $"Level {lvlNext}";
                }
                else
                {
                    var inlineLvl = Regex.Match(line, @"^Level\s+(\d+)$", RegexOptions.IgnoreCase);
                    if (inlineLvl.Success && int.TryParse(inlineLvl.Groups[1].Value, out var lvlInline))
                    {
                        info.DispatchLevel = lvlInline;
                        info.DispatchLevelDisplay = $"Level {lvlInline}";
                    }
                }
            }

            if (info.ReportedStationCount is null)
            {
                var stMatch = Regex.Match(line, @"^Wachen\s*\(\s*(\d+)\s*\)$", RegexOptions.IgnoreCase);
                if (stMatch.Success && int.TryParse(stMatch.Groups[1].Value, out var stCount))
                {
                    info.ReportedStationCount = stCount;
                }
            }

            if (info.ReportedTotalVehicles is null)
            {
                var vehAvail = Regex.Match(line, @"^Fahrzeuge\s*\(\s*(\d+)\s*/\s*(\d+)\s*(?:verf[üu]gbar|einsatzbereit)?\s*\)$", RegexOptions.IgnoreCase);
                if (vehAvail.Success &&
                    int.TryParse(vehAvail.Groups[1].Value, out var avail) &&
                    int.TryParse(vehAvail.Groups[2].Value, out var total))
                {
                    info.ReportedAvailableCount = avail;
                    info.ReportedTotalVehicles = total;
                }
                else
                {
                    var vehSimple = Regex.Match(line, @"^Fahrzeuge\s*\(\s*(\d+)\s*\)$", RegexOptions.IgnoreCase);
                    if (vehSimple.Success && int.TryParse(vehSimple.Groups[1].Value, out var simpleTotal))
                    {
                        info.ReportedTotalVehicles = simpleTotal;
                    }
                }
            }
        }

        return info;
    }

    public static FleetHeaderInfo MergeHeaderInfo(FleetHeaderInfo primary, FleetHeaderInfo secondary) => new()
    {
        MoneyDisplay = primary.MoneyDisplay ?? secondary.MoneyDisplay,
        MoneyEur = primary.MoneyEur ?? secondary.MoneyEur,
        DailyCostsDisplay = primary.DailyCostsDisplay ?? secondary.DailyCostsDisplay,
        DailyCostsEur = primary.DailyCostsEur ?? secondary.DailyCostsEur,
        DispatchLevel = primary.DispatchLevel ?? secondary.DispatchLevel,
        DispatchLevelDisplay = primary.DispatchLevelDisplay ?? secondary.DispatchLevelDisplay,
        ReportedStationCount = primary.ReportedStationCount ?? secondary.ReportedStationCount,
        ReportedAvailableCount = primary.ReportedAvailableCount ?? secondary.ReportedAvailableCount,
        ReportedTotalVehicles = primary.ReportedTotalVehicles ?? secondary.ReportedTotalVehicles
    };

    public static (string Category, StationOrgId Org) ClassifyStationName(string name)
    {
        var lower = name.ToLowerInvariant();
        var hasFeuer = lower.Contains("feuer");
        var hasRettung = lower.Contains("rettung");

        if (hasFeuer && hasRettung)
            return ("Feuer- & Rettungswache", StationOrgId.fw_rd);
        if (Regex.IsMatch(name, @"hospital|klinik|krankenhaus|uniklinik|medizin", RegexOptions.IgnoreCase))
            return ("Krankenhaus / Klinik", StationOrgId.klinik);
        if (Regex.IsMatch(name, @"freiwillige|löschzug|\bffw\b", RegexOptions.IgnoreCase) ||
            Regex.IsMatch(name, @"(?:^|[\s\-/])(?:ff|lz)(?:[\s\-/]|$)", RegexOptions.IgnoreCase))
            return ("Freiwillige Feuerwehr", StationOrgId.fw);
        if (hasFeuer ||
            Regex.IsMatch(name, @"berufsfeuerwehr", RegexOptions.IgnoreCase) ||
            Regex.IsMatch(name, @"(?:^|[\s\-/])bf(?:[\s\-/]|$)", RegexOptions.IgnoreCase))
            return ("Feuerwache", StationOrgId.fw);
        if (hasRettung ||
            Regex.IsMatch(name, @"(?:^|[\s\-/])(?:drk|asb|juh|mhd|brk)(?:[\s\-/]|$)", RegexOptions.IgnoreCase))
            return ("Rettungswache", StationOrgId.rd);
        if (Regex.IsMatch(name, @"polizei|revier|kommissariat", RegexOptions.IgnoreCase))
            return ("Polizeiwache", StationOrgId.pol);

        return ("Sonstige Wache", StationOrgId.sonstige);
    }

    public static (FleetHeaderInfo Header, List<ParsedStationItem> Stations) ParseStationsBlock(string? stationsText)
    {
        var header = ExtractHeaderInfo(stationsText);
        var lines = SplitNonEmptyLines(stationsText);
        if (lines.Count == 0)
            return (header, new List<ParsedStationItem>());

        var searchStart = 0;
        var wachenHeaderIdx = lines.FindIndex(l => Regex.IsMatch(l, @"^Wachen\s*\(\d+\)$", RegexOptions.IgnoreCase));
        if (wachenHeaderIdx >= 0)
            searchStart = wachenHeaderIdx + 1;

        static bool IsInvalidStationCandidate(string line)
        {
            if (IsUiNoiseLine(line)) return true;
            if (Regex.IsMatch(line, @"^Level(?:[\s\u00A0]+\d+)?$", RegexOptions.IgnoreCase)) return true;
            if (Regex.IsMatch(line, @"^[+-]?\d[\d.,\s]*$")) return true;
            if (Regex.IsMatch(line, @"[€$£]|(?:\bEUR\b)", RegexOptions.IgnoreCase)) return true;
            return false;
        }

        var firstLevelPairIdx = -1;
        for (var i = searchStart + 1; i < lines.Count; i++)
        {
            if (StationLevelPairRegex.IsMatch(lines[i]) && !IsInvalidStationCandidate(lines[i - 1]))
            {
                firstLevelPairIdx = i;
                break;
            }
        }

        var alleIdx = -1;
        for (var i = searchStart; i < lines.Count; i++)
        {
            if (firstLevelPairIdx >= 0 && i >= firstLevelPairIdx)
                break;
            if (Regex.IsMatch(lines[i], @"^Alle$", RegexOptions.IgnoreCase))
            {
                alleIdx = i;
                break;
            }
        }

        var startIdx = alleIdx >= 0 ? alleIdx + 1 : searchStart;
        var stations = new List<ParsedStationItem>();

        for (var i = startIdx; i < lines.Count - 1; i++)
        {
            var candidateName = lines[i];
            var levelMatch = StationLevelPairRegex.Match(lines[i + 1]);
            if (levelMatch.Success && !IsInvalidStationCandidate(candidateName))
            {
                var (category, org) = ClassifyStationName(candidateName);
                stations.Add(new ParsedStationItem
                {
                    Id = $"st-{stations.Count + 1}",
                    Name = candidateName,
                    Level = int.TryParse(levelMatch.Groups[1].Value, out var lvl) ? lvl : null,
                    Category = category,
                    Org = org,
                    VehicleCount = 0,
                    Vehicles = new List<ParsedVehicleItem>()
                });
                i += 1;
            }
        }

        return (header, stations);
    }

    public static (string TypeCode, VehicleOrgId Org, bool IsCustomNamed) ClassifyVehicleCallsign(
        string callsign,
        ParsedStationItem? station = null)
    {
        foreach (var rule in VehiclePatternRules)
        {
            if (rule.Regex.IsMatch(callsign))
                return (rule.TypeCode, rule.Org, false);
        }

        var hasFlPrefix = FlPrefixRegex.IsMatch(callsign);
        var bosMatch = BosCodeRegex.Match(callsign);
        if (bosMatch.Success && int.TryParse(bosMatch.Groups[1].Value, out var code))
        {
            if (code == 82) return ("NEF", VehicleOrgId.rd, false);
            if (code == 83) return ("RTW", VehicleOrgId.rd, false);
            if (code == 85) return ("KTW", VehicleOrgId.rd, false);

            if (hasFlPrefix || station?.Org != StationOrgId.pol)
            {
                if (code is 10 or 11 or 12) return ("ELW", VehicleOrgId.fw, false);
                if (code is 14 or 19) return ("MTW", VehicleOrgId.fw, false);
                if (code is >= 21 and <= 26) return ("TLF", VehicleOrgId.fw, false);
                if (code is 30 or 33) return ("DLK", VehicleOrgId.fw, false);
                if (code is >= 40 and <= 49) return ("LF / HLF", VehicleOrgId.fw, false);
                if (code is 51 or 52) return ("RW", VehicleOrgId.fw, false);
                if (code is >= 55 and <= 59) return ("GW", VehicleOrgId.fw, false);
                if (code is >= 60 and <= 69) return ("SW / Logistik", VehicleOrgId.fw, false);
            }
        }

        if (hasFlPrefix)
            return ("Feuerwehr-Fahrzeug", VehicleOrgId.fw, true);

        if (callsign.Contains("rettung", StringComparison.OrdinalIgnoreCase))
            return ("Rettungsdienst (Sonstiges)", VehicleOrgId.rd, true);

        var isPkw = Regex.IsMatch(callsign, @"\bPKW\b", RegexOptions.IgnoreCase);

        if (station is not null)
        {
            return station.Org switch
            {
                StationOrgId.pol => ("Polizei / Streifenwagen", VehicleOrgId.pol, false),
                StationOrgId.klinik => ("Klinik-Einheit / Sonstiges", VehicleOrgId.klinik, true),
                StationOrgId.fw or StationOrgId.fw_rd => (isPkw ? "PKW / Zubringer" : "Sonstiges (Eigenbezeichnung)", VehicleOrgId.fw, true),
                StationOrgId.rd => (isPkw ? "PKW / Zubringer" : "Rettungsdienst (Eigenbezeichnung)", VehicleOrgId.rd, true),
                _ => (isPkw ? "PKW / Zubringer" : "Sonstiges (Eigenbezeichnung)", VehicleOrgId.sonstige, true)
            };
        }

        return (isPkw ? "PKW / Zubringer" : "Sonstiges (Eigenbezeichnung)", VehicleOrgId.sonstige, true);
    }

    public static bool IsAvailableFmsStatus(string? status)
    {
        var trimmed = (status ?? string.Empty).Trim();
        return trimmed is "1" or "2";
    }

    public static ParsedFleetResult BuildParsedFleetResult(
        FleetHeaderInfo header,
        IEnumerable<ParsedStationItem> rawStations,
        IEnumerable<ParsedVehicleItem> rawVehicles,
        string source = "local",
        string? customSummary = null)
    {
        var stationById = new Dictionary<string, ParsedStationItem>(StringComparer.Ordinal);
        var stationByLower = new Dictionary<string, ParsedStationItem>(StringComparer.OrdinalIgnoreCase);

        var stations = new List<ParsedStationItem>();
        var stIdx = 0;
        foreach (var st in rawStations)
        {
            stIdx++;
            var cleanName = st.Name.Trim();
            var fallbackClass = ClassifyStationName(cleanName);
            var cleanSt = new ParsedStationItem
            {
                Id = string.IsNullOrWhiteSpace(st.Id) ? $"st-{stIdx}" : st.Id,
                Name = cleanName,
                Level = st.Level,
                Category = string.IsNullOrWhiteSpace(st.Category) ? fallbackClass.Category : st.Category.Trim(),
                Org = st.Org,
                VehicleCount = 0,
                Vehicles = new List<ParsedVehicleItem>()
            };

            stations.Add(cleanSt);
            stationById[cleanSt.Id] = cleanSt;
            stationByLower.TryAdd(cleanSt.Name.ToLowerInvariant(), cleanSt);
        }

        var vehicles = new List<ParsedVehicleItem>();
        var vehIdx = 0;
        foreach (var v in rawVehicles)
        {
            vehIdx++;
            ParsedStationItem? matched = null;
            if (!string.IsNullOrWhiteSpace(v.StationId))
                stationById.TryGetValue(v.StationId, out matched);
            if (matched is null && !string.IsNullOrWhiteSpace(v.StationName))
                stationByLower.TryGetValue(v.StationName.Trim().ToLowerInvariant(), out matched);

            var cleanModules = (v.Modules ?? new List<string>())
                .Where(m => !string.IsNullOrWhiteSpace(m))
                .Select(m => m.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var rawStatus = (v.Status ?? "2").Trim();
            var statusChar = rawStatus.Length > 0 ? rawStatus[..1] : "2";

            var item = new ParsedVehicleItem
            {
                Id = string.IsNullOrWhiteSpace(v.Id) ? $"veh-{vehIdx}" : v.Id,
                Callsign = v.Callsign.Trim(),
                Status = statusChar,
                TypeCode = v.TypeCode.Trim(),
                Org = v.Org,
                StationId = matched?.Id,
                StationName = matched?.Name ?? (string.IsNullOrWhiteSpace(v.StationName) ? "Nicht zugeordnet" : v.StationName.Trim()),
                IsCustomNamed = v.IsCustomNamed,
                Modules = cleanModules
            };

            vehicles.Add(item);
            if (matched is not null)
            {
                matched.Vehicles.Add(item);
                matched.VehicleCount = matched.Vehicles.Count;
            }
        }

        var groupMap = new Dictionary<string, VehicleTypeGroup>(StringComparer.OrdinalIgnoreCase);
        var statusBreakdown = new Dictionary<string, int>();
        var vehiclesByOrg = Enum.GetValues<VehicleOrgId>().ToDictionary(k => k, _ => 0);
        var computedAvailable = 0;
        var customNamedCount = 0;

        foreach (var v in vehicles)
        {
            vehiclesByOrg[v.Org]++;
            statusBreakdown[v.Status] = statusBreakdown.TryGetValue(v.Status, out var sc) ? sc + 1 : 1;

            var avail = IsAvailableFmsStatus(v.Status);
            if (avail) computedAvailable++;
            if (v.IsCustomNamed) customNamedCount++;

            var gKey = $"{(v.IsCustomNamed ? "custom" : "std")}::{v.Org}::{v.TypeCode}";
            if (groupMap.TryGetValue(gKey, out var existing))
            {
                existing.Count++;
                if (avail) existing.AvailableCount++;
                if (existing.SampleCallsigns.Count < 6 && !existing.SampleCallsigns.Contains(v.Callsign))
                    existing.SampleCallsigns.Add(v.Callsign);
            }
            else
            {
                groupMap[gKey] = new VehicleTypeGroup
                {
                    Id = $"grp-{groupMap.Count + 1}",
                    TypeCode = v.TypeCode,
                    Org = v.Org,
                    Count = 1,
                    AvailableCount = avail ? 1 : 0,
                    IsCustomNamed = v.IsCustomNamed,
                    SampleCallsigns = new List<string> { v.Callsign }
                };
            }
        }

        var deCompare = StringComparer.Create(CultureInfo.GetCultureInfo("de-DE"), ignoreCase: true);
        var vehicleTypeGroups = groupMap.Values
            .OrderBy(g => g.IsCustomNamed ? 1 : 0)
            .ThenByDescending(g => g.Count)
            .ThenBy(g => g.TypeCode, deCompare)
            .ToList();

        var stationsByOrg = Enum.GetValues<StationOrgId>().ToDictionary(k => k, _ => 0);
        foreach (var st in stations)
            stationsByOrg[st.Org]++;

        var vehicleCount = vehicles.Count;
        var availableCount = vehicleCount > 0 ? computedAvailable : (header.ReportedAvailableCount ?? 0);
        var unavailableCount = Math.Max(0, vehicleCount - availableCount);

        var summary = customSummary?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(summary))
        {
            var parts = new List<string>();
            if (stations.Count > 0)
                parts.Add($"{stations.Count} {(stations.Count == 1 ? "Wache" : "Wachen")}");
            if (vehicleCount > 0)
                parts.Add($"{vehicleCount} {(vehicleCount == 1 ? "Fahrzeug" : "Fahrzeuge")} ({availableCount}/{vehicleCount} verfügbar)");
            if (!string.IsNullOrWhiteSpace(header.MoneyDisplay))
                parts.Add($"Kontostand {header.MoneyDisplay}");

            summary = parts.Count > 0
                ? $"Auswertung abgeschlossen: {string.Join(", ", parts)}."
                : "Keine Wachen oder Fahrzeuge im eingefügten Text erkannt.";
        }

        return new ParsedFleetResult
        {
            Source = source,
            Summary = summary,
            Header = header,
            Stations = stations,
            Vehicles = vehicles,
            VehicleTypeGroups = vehicleTypeGroups,
            Totals = new FleetTotals
            {
                StationCount = stations.Count,
                VehicleCount = vehicleCount,
                AvailableCount = availableCount,
                UnavailableCount = unavailableCount,
                StatusBreakdown = statusBreakdown,
                StationsByOrg = stationsByOrg,
                VehiclesByOrg = vehiclesByOrg,
                CustomNamedCount = customNamedCount
            }
        };
    }

    public static ParsedFleetResult ParseFleetImport(string? stationsText, string? vehiclesText)
    {
        var step1 = ParseStationsBlock(stationsText);
        var step2Header = ExtractHeaderInfo(vehiclesText);
        var mergedHeader = MergeHeaderInfo(step1.Header, step2Header);

        var stations = step1.Stations.Select(st => new ParsedStationItem
        {
            Id = st.Id,
            Name = st.Name,
            Level = st.Level,
            Category = st.Category,
            Org = st.Org,
            VehicleCount = 0,
            Vehicles = new List<ParsedVehicleItem>()
        }).ToList();

        var stationsByLower = new Dictionary<string, List<ParsedStationItem>>(StringComparer.OrdinalIgnoreCase);
        foreach (var st in stations)
        {
            var key = st.Name.ToLowerInvariant();
            if (!stationsByLower.TryGetValue(key, out var list))
            {
                list = new List<ParsedStationItem>();
                stationsByLower[key] = list;
            }
            list.Add(st);
        }

        var duplicateCursor = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        var vehicles = new List<ParsedVehicleItem>();
        var vehLines = SplitNonEmptyLines(vehiclesText);

        if (vehLines.Count > 0)
        {
            var searchStart = 0;
            var vehHeaderIdx = vehLines.FindIndex(l => Regex.IsMatch(l, @"^Fahrzeuge\s*\(.+\)$", RegexOptions.IgnoreCase));
            if (vehHeaderIdx >= 0)
                searchStart = vehHeaderIdx + 1;

            var alleIdx = -1;
            for (var i = searchStart; i < vehLines.Count; i++)
            {
                if (Regex.IsMatch(vehLines[i], @"^Alle$", RegexOptions.IgnoreCase))
                {
                    alleIdx = i;
                    break;
                }
            }

            var startIdx = alleIdx >= 0 ? alleIdx + 1 : searchStart;
            ParsedStationItem? currentStation = null;

            for (var i = startIdx; i < vehLines.Count; i++)
            {
                var line = vehLines[i];
                var lower = line.ToLowerInvariant();

                // 1. Exakter Treffer auf Wache aus Schritt 1
                if (stationsByLower.TryGetValue(lower, out var knownList) && knownList.Count > 0)
                {
                    var cursorIdx = duplicateCursor.TryGetValue(lower, out var c) ? c : 0;
                    currentStation = knownList[Math.Min(cursorIdx, knownList.Count - 1)];
                    duplicateCursor[lower] = cursorIdx + 1;
                    continue;
                }

                if (IsUiNoiseLine(line))
                    continue;

                // 2. Einstelliger FMS-Status (0-9) gefolgt vom Funkrufnamen
                if (SingleDigitRegex.IsMatch(line) && i + 1 < vehLines.Count)
                {
                    var nextLine = vehLines[i + 1];
                    if (!IsUiNoiseLine(nextLine) &&
                        !stationsByLower.ContainsKey(nextLine.ToLowerInvariant()) &&
                        !SingleDigitRegex.IsMatch(nextLine))
                    {
                        var (typeCode, org, isCustom) = ClassifyVehicleCallsign(nextLine, currentStation);
                        vehicles.Add(new ParsedVehicleItem
                        {
                            Id = $"veh-{vehicles.Count + 1}",
                            Callsign = nextLine,
                            Status = line,
                            TypeCode = typeCode,
                            Org = org,
                            StationId = currentStation?.Id,
                            StationName = currentStation?.Name ?? "Nicht zugeordnet",
                            IsCustomNamed = isCustom
                        });
                        i += 1;
                        continue;
                    }
                }

                // 3. Fallback-Wachenerkennung aus Schritt 2
                if (!SingleDigitRegex.IsMatch(line) &&
                    !FilterChipNoiseRegex.IsMatch(line) &&
                    i + 2 < vehLines.Count &&
                    SingleDigitRegex.IsMatch(vehLines[i + 1]) &&
                    !IsUiNoiseLine(vehLines[i + 2]) &&
                    !SingleDigitRegex.IsMatch(vehLines[i + 2]))
                {
                    if (stationsByLower.TryGetValue(lower, out var existingList) && existingList.Count > 0)
                    {
                        currentStation = existingList[0];
                    }
                    else
                    {
                        var (category, org) = ClassifyStationName(line);
                        var created = new ParsedStationItem
                        {
                            Id = $"st-{stations.Count + 1}",
                            Name = line,
                            Level = null,
                            Category = category,
                            Org = org,
                            VehicleCount = 0,
                            Vehicles = new List<ParsedVehicleItem>()
                        };
                        stations.Add(created);
                        stationsByLower[lower] = new List<ParsedStationItem> { created };
                        currentStation = created;
                    }
                }
            }
        }

        return BuildParsedFleetResult(mergedHeader, stations, vehicles, source: "local");
    }

    public static StationsPreviewInfo BuildStationsLivePreview(string? stationsText)
    {
        var (header, stations) = ParseStationsBlock(stationsText);
        var parts = new List<string>();

        if (stations.Count > 0)
            parts.Add($"{stations.Count} {(stations.Count == 1 ? "Wache" : "Wachen")}");
        if (!string.IsNullOrWhiteSpace(header.MoneyDisplay))
            parts.Add($"Kontostand {header.MoneyDisplay}");
        if (!string.IsNullOrWhiteSpace(header.DailyCostsDisplay))
            parts.Add($"Tägl. Kosten {header.DailyCostsDisplay}");
        if (!string.IsNullOrWhiteSpace(header.DispatchLevelDisplay))
            parts.Add(header.DispatchLevelDisplay);

        var summary = parts.Count switch
        {
            0 => string.Empty,
            1 => $"{parts[0]} erkannt",
            _ => $"{string.Join(", ", parts.Take(parts.Count - 1))} und {parts[^1]} erkannt"
        };

        return new StationsPreviewInfo(header, stations, summary);
    }

    public static VehiclesPreviewInfo BuildVehiclesLivePreview(string? stationsText, string? vehiclesText)
    {
        var step1 = ParseStationsBlock(stationsText);
        var step1Names = new HashSet<string>(step1.Stations.Select(s => s.Name), StringComparer.OrdinalIgnoreCase);
        var parsed = ParseFleetImport(stationsText, vehiclesText);

        var matchedCount = parsed.Vehicles.Count(v => !string.IsNullOrWhiteSpace(v.StationName) && step1Names.Contains(v.StationName));
        var autoDetectedCount = parsed.Stations.Count(s => !step1Names.Contains(s.Name));

        var summary = string.Empty;
        if (parsed.Totals.VehicleCount > 0)
        {
            var baseText = $"{parsed.Totals.VehicleCount} {(parsed.Totals.VehicleCount == 1 ? "Fahrzeug" : "Fahrzeuge")} ({parsed.Totals.AvailableCount}/{parsed.Totals.VehicleCount} verfügbar) erkannt";
            if (step1.Stations.Count > 0 && matchedCount > 0)
                summary = $"{baseText} und den Wachen aus Schritt 1 zugeordnet";
            else if (parsed.Stations.Count > 0)
                summary = $"{baseText} auf {parsed.Stations.Count} {(parsed.Stations.Count == 1 ? "erkannter Wache" : "erkannten Wachen")}";
            else
                summary = baseText;
        }

        return new VehiclesPreviewInfo(
            parsed.Header,
            parsed.Totals.VehicleCount,
            parsed.Totals.AvailableCount,
            matchedCount,
            autoDetectedCount,
            summary);
    }

    public static bool StationMatchesOrgFilter(StationOrgId stationOrg, FilterOrgId filter)
    {
        if (filter == FilterOrgId.all) return true;
        if (stationOrg == StationOrgId.fw_rd && filter is FilterOrgId.fw or FilterOrgId.rd) return true;
        return string.Equals(stationOrg.ToString(), filter.ToString(), StringComparison.OrdinalIgnoreCase);
    }
}