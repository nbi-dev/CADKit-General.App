using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using CADKit.Desktop.Models;

namespace CADKit.Desktop.Services;

public static class LeitstelleNamer
{
    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "feuerwehr", "freiwillige", "freiwilligen", "berufsfeuerwehr", "feuerwache",
        "feuerwehrwache", "hauptfeuerwache", "hauptwache", "feuer", "feuer-und", "und",
        "rettungswache", "rettungsdienstwache", "rettungsdienst", "rettung",
        "notarztstandort", "notarzt", "polizeiwache", "polizeirevier",
        "polizeikommissariat", "polizeidirektion", "polizeiinspektion",
        "polizeipräsidium", "polizei", "revier", "kommissariat", "klinik", "kliniken",
        "klinikum", "hospital", "krankenhaus", "uniklinik", "universitätsklinikum",
        "medizin", "medizinisches", "zentrum", "wache", "standort", "dienststelle",
        "zug", "löschzug", "löschgruppe", "ortsfeuerwehr", "stadtteil", "abteilung",
        "einheit", "gruppe", "basis", "stützpunkt", "lz", "lg", "of", "ofw", "ff",
        "ffw", "bf", "fw", "rd", "pol", "drk", "asb", "juh", "mhd", "brk", "thw",
        "dlrg", "florian", "fl", "rotkreuz", "sama", "akkon", "johannes", "christoph",
        "kater", "heros", "pelikan", "pony", "streife", "rtw", "rtwrtw", "nef", "ktw",
        "itw", "naw", "rth", "hlf", "lf", "tlf", "dlk", "elw", "rw", "sw", "gw",
        "gwg", "gwa", "gwl", "gwm", "mtw", "kdow", "tsf", "mlf", "wlf", "fustw",
        "grukw", "gefkw", "lebefkw", "pkw", "lkw", "level", "st", "sankt", "elisabeth",
        "marien", "josef", "joseph", "franziskus", "vinzenz", "katholisches",
        "evangelisches", "nord", "süd", "ost", "west", "mitte", "stadt", "stadtmitte",
        "innenstadt", "altstadt", "neustadt", "am", "an", "der", "die", "das", "im",
        "in", "zu", "zur", "zum", "bei", "von", "für", "mit", "ohne", "reserve",
        "sonstige", "sonstiges", "ändern", "r"
    };

    private static readonly Dictionary<string, string> TownToDistrict = new(StringComparer.OrdinalIgnoreCase)
    {
        // Kreis Steinburg (SH)
        ["oelixdorf"] = "Kreis Steinburg",
        ["breitenburg"] = "Kreis Steinburg",
        ["münsterdorf"] = "Kreis Steinburg",
        ["altenmoor"] = "Kreis Steinburg",
        ["itzehoe"] = "Kreis Steinburg",
        ["glückstadt"] = "Kreis Steinburg",
        ["wilster"] = "Kreis Steinburg",
        ["kellinghusen"] = "Kreis Steinburg",
        ["hohenlockstedt"] = "Kreis Steinburg",
        ["lägerdorf"] = "Kreis Steinburg",
        ["krempe"] = "Kreis Steinburg",
        ["horst"] = "Kreis Steinburg",
        ["brokdorf"] = "Kreis Steinburg",
        ["wewelsfleth"] = "Kreis Steinburg",
        ["beidenfleth"] = "Kreis Steinburg",
        ["dägeling"] = "Kreis Steinburg",
        ["heiligenstedten"] = "Kreis Steinburg",
        ["hohenaspe"] = "Kreis Steinburg",
        ["neuenbrook"] = "Kreis Steinburg",
        ["rethwisch"] = "Kreis Steinburg",
        ["steinburg"] = "Kreis Steinburg",

        // Kreis Pinneberg (SH)
        ["pinneberg"] = "Pinneberg",
        ["elmshorn"] = "Pinneberg",
        ["wedel"] = "Pinneberg",
        ["uetersen"] = "Pinneberg",
        ["quickborn"] = "Pinneberg",
        ["halstenbek"] = "Pinneberg",
        ["rellingen"] = "Pinneberg",
        ["tornesch"] = "Pinneberg",
        ["barmstedt"] = "Pinneberg",
        ["schenefeld"] = "Pinneberg",

        // Kreis Steinfurt (NRW)
        ["steinfurt"] = "Kreis Steinfurt",
        ["rheine"] = "Kreis Steinfurt",
        ["ibbenbüren"] = "Kreis Steinfurt",
        ["emsdetten"] = "Kreis Steinfurt",
        ["greven"] = "Kreis Steinfurt",
        ["ochtrup"] = "Kreis Steinfurt",
        ["lengerich"] = "Kreis Steinfurt",

        // Beckum / Kreis Warendorf (NRW)
        ["neubeckum"] = "Beckum",
        ["vellern"] = "Beckum",
        ["roland"] = "Beckum"
    };

    private static readonly Dictionary<string, string> KnownPlaces = new(StringComparer.OrdinalIgnoreCase)
    {
        ["berlin"] = "Berlin", ["hamburg"] = "Hamburg", ["münchen"] = "München",
        ["köln"] = "Köln", ["frankfurt"] = "Frankfurt", ["stuttgart"] = "Stuttgart",
        ["düsseldorf"] = "Düsseldorf", ["leipzig"] = "Leipzig", ["dortmund"] = "Dortmund",
        ["essen"] = "Essen", ["bremen"] = "Bremen", ["dresden"] = "Dresden",
        ["hannover"] = "Hannover", ["nürnberg"] = "Nürnberg", ["duisburg"] = "Duisburg",
        ["bochum"] = "Bochum", ["wuppertal"] = "Wuppertal", ["bielefeld"] = "Bielefeld",
        ["bonn"] = "Bonn", ["münster"] = "Münster", ["mannheim"] = "Mannheim",
        ["karlsruhe"] = "Karlsruhe", ["augsburg"] = "Augsburg", ["wiesbaden"] = "Wiesbaden",
        ["mönchengladbach"] = "Mönchengladbach", ["gelsenkirchen"] = "Gelsenkirchen",
        ["aachen"] = "Aachen", ["braunschweig"] = "Braunschweig", ["kiel"] = "Kiel",
        ["chemnitz"] = "Chemnitz", ["halle"] = "Halle", ["magdeburg"] = "Magdeburg",
        ["freiburg"] = "Freiburg", ["krefeld"] = "Krefeld", ["mainz"] = "Mainz",
        ["lübeck"] = "Lübeck", ["erfurt"] = "Erfurt", ["oberhausen"] = "Oberhausen",
        ["rostock"] = "Rostock", ["kassel"] = "Kassel", ["hagen"] = "Hagen",
        ["potsdam"] = "Potsdam", ["saarbrücken"] = "Saarbrücken", ["hamm"] = "Hamm",
        ["ludwigshafen"] = "Ludwigshafen", ["mülheim"] = "Mülheim", ["oldenburg"] = "Oldenburg",
        ["osnabrück"] = "Osnabrück", ["leverkusen"] = "Leverkusen", ["solingen"] = "Solingen",
        ["darmstadt"] = "Darmstadt", ["heidelberg"] = "Heidelberg", ["herne"] = "Herne",
        ["neuss"] = "Neuss", ["regensburg"] = "Regensburg", ["paderborn"] = "Paderborn",
        ["ingolstadt"] = "Ingolstadt", ["offenbach"] = "Offenbach", ["fürth"] = "Fürth",
        ["würzburg"] = "Würzburg", ["ulm"] = "Ulm", ["heilbronn"] = "Heilbronn",
        ["pforzheim"] = "Pforzheim", ["wolfsburg"] = "Wolfsburg", ["göttingen"] = "Göttingen",
        ["bottrop"] = "Bottrop", ["reutlingen"] = "Reutlingen", ["koblenz"] = "Koblenz",
        ["bremerhaven"] = "Bremerhaven", ["recklinghausen"] = "Recklinghausen",
        ["erlangen"] = "Erlangen", ["jena"] = "Jena", ["remscheid"] = "Remscheid",
        ["trier"] = "Trier", ["salzgitter"] = "Salzgitter", ["moers"] = "Moers",
        ["siegen"] = "Siegen", ["hildesheim"] = "Hildesheim", ["cottbus"] = "Cottbus",
        ["gütersloh"] = "Gütersloh", ["beckum"] = "Beckum", ["ahlen"] = "Ahlen",
        ["warendorf"] = "Warendorf", ["oelde"] = "Oelde", ["ennigerloh"] = "Ennigerloh",
        ["pinneberg"] = "Pinneberg", ["flensburg"] = "Flensburg", ["neumünster"] = "Neumünster",
        ["norderstedt"] = "Norderstedt", ["stade"] = "Stade", ["lüneburg"] = "Lüneburg",
        ["celle"] = "Celle", ["eschede"] = "Eschede", ["unna"] = "Unna", ["soest"] = "Soest",
        ["lippstadt"] = "Lippstadt", ["arnsberg"] = "Arnsberg", ["iserlohn"] = "Iserlohn",
        ["minden"] = "Minden", ["detmold"] = "Detmold", ["düren"] = "Düren",
        ["wesel"] = "Wesel", ["kleve"] = "Kleve", ["viersen"] = "Viersen",
        ["borken"] = "Borken", ["coesfeld"] = "Coesfeld",
        ["schleswig"] = "Schleswig-Holstein", ["bayern"] = "Bayern",
        ["nrw"] = "Nordrhein-Westfalen", ["hessen"] = "Hessen", ["sachsen"] = "Sachsen",
        ["niedersachsen"] = "Niedersachsen", ["brandenburg"] = "Brandenburg",
        ["thüringen"] = "Thüringen", ["saarland"] = "Saarland"
    };

    private static readonly Dictionary<string, string> DistrictCodeMap = new(StringComparer.OrdinalIgnoreCase)
    {
        ["IZ"] = "Kreis Steinburg", ["PI"] = "Pinneberg", ["SE"] = "Kreis Segeberg",
        ["OD"] = "Kreis Stormarn", ["RZ"] = "Herzogtum Lauenburg", ["NF"] = "Nordfriesland",
        ["HEI"] = "Dithmarschen", ["PLÖ"] = "Kreis Plön", ["OH"] = "Ostholstein",
        ["SL"] = "Schleswig-Flensburg", ["WAF"] = "Kreis Warendorf", ["HAM"] = "Hamm",
        ["LEV"] = "Leverkusen", ["HH"] = "Hamburg", ["HB"] = "Bremen", ["KI"] = "Kiel",
        ["HL"] = "Lübeck", ["FL"] = "Flensburg", ["NMS"] = "Neumünster", ["DO"] = "Dortmund",
        ["MS"] = "Münster", ["BI"] = "Bielefeld", ["BN"] = "Bonn", ["AC"] = "Aachen",
        ["DD"] = "Dresden", ["RE"] = "Kreis Recklinghausen", ["UN"] = "Kreis Unna",
        ["EN"] = "Ennepe-Ruhr-Kreis", ["ME"] = "Kreis Mettmann",
        ["GL"] = "Rheinisch-Bergischer Kreis", ["GM"] = "Oberbergischer Kreis",
        ["SU"] = "Rhein-Sieg-Kreis", ["BM"] = "Rhein-Erft-Kreis", ["BOR"] = "Kreis Borken",
        ["COE"] = "Kreis Coesfeld", ["GT"] = "Kreis Gütersloh", ["PB"] = "Kreis Paderborn",
        ["SO"] = "Kreis Soest", ["HSK"] = "Hochsauerlandkreis", ["MK"] = "Märkischer Kreis",
        ["OE"] = "Kreis Olpe", ["SI"] = "Siegen-Wittgenstein", ["STD"] = "Landkreis Stade",
        ["LG"] = "Landkreis Lüneburg", ["CE"] = "Landkreis Celle"
    };

    private static readonly Regex TokenSplitRegex = new(@"[()\[\],.:;!?/\\+&]+", RegexOptions.Compiled);
    private static readonly Regex PureNumberRegex = new(@"^\d+(?:[-/]\d+)?$", RegexOptions.Compiled);
    private static readonly Regex VehicleCodeRegex = new(@"^(?:hlf|lf|tlf|dlk|elw|sw|gw|rw|rtw|nef|ktw)\d*$", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex RadioCodeRegex = new(@"\b(?:Fl|Florian|Rettung|Rotkreuz|Akkon|Sama)\s+([A-ZÄÖÜ]{2,3})\b", RegexOptions.Compiled);
    private static readonly Regex UpperDistrictCodeRegex = new(@"^[A-ZÄÖÜ]{2,3}$", RegexOptions.Compiled);
    private static readonly Regex StDotRegex = new(@"\bst\.", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex BuildingSuffixRegex = new(@"(?:hospital|klinik|krankenhaus|feuerwehr|feuerwache|rettungswache|polizeiwache|wache)$", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex CapitalizedWordRegex = new(@"^[A-ZÄÖÜ][a-zäöüß-]+$", RegexOptions.Compiled);

    public static string GenerateLeitstelleName(
        IEnumerable<string> stationNames,
        IEnumerable<string> vehicleCallsigns,
        int slotNumber = 1)
    {
        var stList = stationNames.Where(s => !string.IsNullOrWhiteSpace(s)).ToList();
        var vehList = vehicleCallsigns.Where(v => !string.IsNullOrWhiteSpace(v)).ToList();

        var fallback = $"Leitstelle {slotNumber}";
        if (stList.Count == 0 && vehList.Count == 0)
            return fallback;

        var placeCounts = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);
        var districtCounts = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);
        var codeCounts = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);
        var stCodeCount = 0.0;
        var steinburgTownHits = 0.0;
        var steinfurtTownHits = 0.0;

        static void AddScore(Dictionary<string, double> map, string key, double weight)
        {
            map[key] = map.TryGetValue(key, out var cur) ? cur + weight : weight;
        }

        void InspectText(string text, double weight, bool isCallsign)
        {
            var radioMatch = RadioCodeRegex.Match(text);
            if (radioMatch.Success)
            {
                var code = radioMatch.Groups[1].Value.ToUpperInvariant();
                if (code == "ST")
                {
                    stCodeCount += weight;
                }
                else if (DistrictCodeMap.TryGetValue(code, out var distFromRadio))
                {
                    AddScore(codeCounts, distFromRadio, weight);
                }
            }

            var tokens = TokenSplitRegex.Replace(text, " ")
                .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);

            foreach (var rawToken in tokens)
            {
                if (PureNumberRegex.IsMatch(rawToken) || VehicleCodeRegex.IsMatch(rawToken))
                    continue;

                if (UpperDistrictCodeRegex.IsMatch(rawToken))
                {
                    var upper = rawToken.ToUpperInvariant();
                    if (upper == "ST" && !StDotRegex.IsMatch(text))
                    {
                        stCodeCount += weight;
                        continue;
                    }

                    if (DistrictCodeMap.TryGetValue(upper, out var distName) &&
                        upper is not ("FL" or "LG") &&
                        !StopWords.Contains(upper))
                    {
                        AddScore(codeCounts, distName, weight);
                        continue;
                    }
                }

                var lower = rawToken.ToLowerInvariant();
                if (lower.Length < 3 || StopWords.Contains(lower))
                    continue;

                if (BuildingSuffixRegex.IsMatch(lower))
                    continue;

                if (TownToDistrict.TryGetValue(lower, out var mappedDistrict))
                {
                    AddScore(districtCounts, mappedDistrict, weight);
                    if (mappedDistrict == "Kreis Steinburg") steinburgTownHits += weight;
                    if (mappedDistrict == "Kreis Steinfurt") steinfurtTownHits += weight;
                    if (mappedDistrict == "Beckum") AddScore(placeCounts, "Beckum", weight);
                }

                if (KnownPlaces.TryGetValue(lower, out var knownPlace))
                {
                    AddScore(placeCounts, knownPlace, weight * 1.4);
                    continue;
                }

                if (isCallsign && rawToken.Length <= 3)
                    continue;

                if (CapitalizedWordRegex.IsMatch(rawToken))
                {
                    AddScore(placeCounts, CapitalizePlace(rawToken), weight);
                }
            }
        }

        foreach (var st in stList)
            InspectText(st, 3.0, isCallsign: false);

        foreach (var cs in vehList)
            InspectText(cs, 1.0, isCallsign: true);

        if (stCodeCount > 0)
        {
            if (steinburgTownHits > 0 || (steinfurtTownHits == 0 && stCodeCount >= 2))
                AddScore(districtCounts, "Kreis Steinburg", stCodeCount * 1.5);
            else if (steinfurtTownHits > 0)
                AddScore(districtCounts, "Kreis Steinfurt", stCodeCount * 1.5);
        }

        foreach (var (dist, score) in codeCounts)
            AddScore(districtCounts, dist, score * 1.5);

        var sortedDistricts = districtCounts.OrderByDescending(kv => kv.Value).ToList();
        var sortedPlaces = placeCounts.OrderByDescending(kv => kv.Value).ToList();

        if (sortedDistricts.Count > 0)
        {
            var topDistrict = sortedDistricts[0];
            var topPlaceScore = sortedPlaces.Count > 0 ? sortedPlaces[0].Value : 0.0;
            var topPlaceName = sortedPlaces.Count > 0 ? sortedPlaces[0].Key : string.Empty;

            if (!string.Equals(topDistrict.Key, topPlaceName, StringComparison.OrdinalIgnoreCase) &&
                topDistrict.Value >= Math.Max(4.0, topPlaceScore * 0.85))
            {
                return $"Leitstelle {topDistrict.Key}";
            }
        }

        if (sortedPlaces.Count > 0)
        {
            var topPlace = sortedPlaces[0];
            var totalScore = sortedPlaces.Sum(kv => kv.Value);
            var dominance = totalScore > 0 ? topPlace.Value / totalScore : 1.0;

            if (sortedPlaces.Count >= 4 && dominance < 0.42 && topPlace.Value >= 3.0)
                return $"Leitstelle {topPlace.Key} & Umland";

            return $"Leitstelle {topPlace.Key}";
        }

        if (sortedDistricts.Count > 0)
            return $"Leitstelle {sortedDistricts[0].Key}";

        return fallback;
    }

    public static string GenerateLeitstelleName(ParsedFleetResult result, int slotNumber = 1) =>
        GenerateLeitstelleName(
            result.Stations.Select(s => s.Name),
            result.Vehicles.Select(v => v.Callsign),
            slotNumber);

    private static string CapitalizePlace(string token)
    {
        var parts = token.Split('-');
        for (var i = 0; i < parts.Length; i++)
        {
            if (parts[i].Length > 0)
            {
                parts[i] = char.ToUpperInvariant(parts[i][0]) + parts[i][1..].ToLowerInvariant();
            }
        }
        return string.Join('-', parts);
    }
}