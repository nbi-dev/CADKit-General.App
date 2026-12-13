using System.Collections.Generic;

namespace CADKit.Desktop.Models;

public sealed record NotrufPhrase(string Id, string Tag, string Text);

public sealed record NotrufChecklistItem(string Id, string Label);

public sealed record NotrufRedFlag(string Trigger, string Action);

public sealed record NotrufScenario(
    string Id,
    string Label,
    string ShortLabel,
    string AccentHex,
    string IconData,
    string Intro,
    IReadOnlyList<NotrufPhrase> Phrases,
    IReadOnlyList<NotrufChecklistItem> Checklist,
    IReadOnlyList<NotrufRedFlag> RedFlags);

public static class NotrufCatalog
{
    public static readonly IReadOnlyList<NotrufScenario> Scenarios = new[]
    {
        new NotrufScenario(
            Id: "general",
            Label: "Einstieg / Allgemein",
            ShortLabel: "Einstieg",
            AccentHex: "#2563EB",
            IconData: "M6.62,10.79C8.06,13.62 10.38,15.94 13.21,17.38L15.41,15.18C15.69,14.9 16.08,14.82 16.43,14.93C17.55,15.3 18.75,15.5 20,15.5A1,1 0 0,1 21,16.5V20A1,1 0 0,1 20,21A17,17 0 0,1 3,4A1,1 0 0,1 4,3H7.5A1,1 0 0,1 8.5,4C8.5,5.25 8.7,6.45 9.07,7.57C9.18,7.92 9.1,8.31 8.82,8.59L6.62,10.79Z",
            Intro: "Standard-Ablauf für die Gesprächseröffnung, schnelle Ortssicherung und Einordnung der Lage.",
            Phrases: new[]
            {
                new NotrufPhrase("gen-open", "Gesprächseröffnung", "Notruf Feuerwehr und Rettungsdienst, wo genau ist der Notfallort?"),
                new NotrufPhrase("gen-loc", "Ortsabfrage präzisieren", "Nennen Sie mir bitte zuerst Ort, Straße, Hausnummer und falls bekannt Etage oder Gebäudeteil."),
                new NotrufPhrase("gen-what", "Lage erfassen", "Was genau ist passiert und wie viele Personen sind aktuell betroffen?"),
                new NotrufPhrase("gen-callback", "Rückruf & Sicherheit", "Sind Sie selbst in Sicherheit? Bleiben Sie bitte kurz in der Leitung für mögliche Rückfragen."),
                new NotrufPhrase("gen-close", "Verabschiedung", "Die Einsatzkräfte sind bereits alarmiert und auf dem Weg. Bitte weisen Sie die Fahrzeuge nach Möglichkeit ein.")
            },
            Checklist: new[]
            {
                new NotrufChecklistItem("gen-c1", "Genauen Einsatzort (Ort, Straße, Hausnummer, Objekt) gesichert"),
                new NotrufChecklistItem("gen-c2", "Art des Ereignisses (Medizin, Brand, TH, Polizei) geklärt"),
                new NotrufChecklistItem("gen-c3", "Anzahl betroffener oder verletzter Personen erfragt"),
                new NotrufChecklistItem("gen-c4", "Akute Lebensgefahr oder Eigengefährdung abgeklärt"),
                new NotrufChecklistItem("gen-c5", "Zufahrt, Klingelschild oder Einweiser abgestimmt")
            },
            RedFlags: new[]
            {
                new NotrufRedFlag(
                    "Gespräch droht abzubrechen oder Anrufer ist in Panik",
                    "Adresse sofort wiederholen lassen und verifizieren, bevor Detailfragen gestellt werden."),
                new NotrufRedFlag(
                    "Mehrere Verletzte oder unklare Großlage",
                    "Frühzeitig Führungsdienst (ELW/OrgL) und zusätzliche Rettungsmittel vorplanen.")
            }),

        new NotrufScenario(
            Id: "medical",
            Label: "Medizin",
            ShortLabel: "Medizin",
            AccentHex: "#F59E0B",
            IconData: "M12,21.35L10.55,20.03C5.4,15.36 2,12.27 2,8.5C2,5.41 4.42,3 7.5,3C9.24,3 10.91,3.81 12,5.08C13.09,3.81 14.76,3 16.5,3C19.58,3 22,5.41 22,8.5C22,12.27 18.6,15.36 13.45,20.03L12,21.35Z",
            Intro: "Strukturierte Abfrage von Bewusstsein, Atmung und Leitsymptomen für RTW und NEF.",
            Phrases: new[]
            {
                new NotrufPhrase("med-conscious", "Bewusstsein prüfen", "Ist die Person wach und ansprechbar? Reagiert sie, wenn Sie sie laut ansprechen oder an der Schulter rütteln?"),
                new NotrufPhrase("med-breathing", "Atmung prüfen", "Atmet die Person normal und regelmäßig? Achten Sie bitte auf deutliche Brustkorbbewegungen."),
                new NotrufPhrase("med-symptoms", "Leitsymptom klären", "Welche Beschwerden bestehen aktuell, zum Beispiel Brustschmerzen, Atemnot, starke Blutung oder Lähmungen?"),
                new NotrufPhrase("med-cpr", "Anleitung Reanimation", "Legen Sie die Person flach auf den Rücken und drücken Sie fest und schnell mittig auf den Brustkorb, etwa zweimal pro Sekunde."),
                new NotrufPhrase("med-stable", "Seitenlage & Betreuung", "Drehen Sie die Person bei vorhandener normaler Atmung in die stabile Seitenlage und beobachten Sie die Atmung weiter.")
            },
            Checklist: new[]
            {
                new NotrufChecklistItem("med-c1", "Bewusstseinszustand (wach, eingetrübt, bewusstlos) geklärt"),
                new NotrufChecklistItem("med-c2", "Atmung (normal, Atemnot, Schnappatmung, keine Atmung) geprüft"),
                new NotrufChecklistItem("med-c3", "Ungefähres Alter und Hauptbeschwerden erfasst"),
                new NotrufChecklistItem("med-c4", "Starke Blutungen oder Verletzungsmechanismus abgefragt"),
                new NotrufChecklistItem("med-c5", "Erste-Hilfe-Anweisung gegeben und Zugang zum Haus geklärt")
            },
            RedFlags: new[]
            {
                new NotrufRedFlag(
                    "Bewusstlosigkeit oder fehlende/abnormale Atmung (Schnappatmung)",
                    "Sofort RTW + NEF (bzw. First Responder) alarmieren und Telefon-Reanimation anleiten."),
                new NotrufRedFlag(
                    "Akute Brustschmerzen, starke Atemnot oder Schlaganfall-Anzeichen",
                    "Notarzt-Indikation (NEF + RTW) prüfen und Patienten nicht selbst laufen lassen.")
            }),

        new NotrufScenario(
            Id: "fire",
            Label: "Brand / Rauch",
            ShortLabel: "Brand",
            AccentHex: "#EF4444",
            IconData: "M17.66,11.2C17.43,10.9 17.15,10.64 16.89,10.38C16.22,9.78 15.46,9.35 14.82,8.72C13.33,7.26 13,4.85 13.95,3C13,3.23 12.17,3.75 11.46,4.32C8.87,6.4 7.85,10.07 9.07,13.22C9.11,13.32 9.15,13.42 9.15,13.55C9.15,13.77 9,13.97 8.8,14.05C8.57,14.15 8.33,14.09 8.14,13.93C8.08,13.88 8.04,13.83 8,13.76C6.87,12.33 6.69,10.28 7.45,8.64C5.78,10 4.87,12.3 5,14.47C5.06,14.97 5.12,15.47 5.29,15.97C5.43,16.57 5.7,17.17 6,17.7C7.08,19.43 8.95,20.67 10.96,20.92C13.1,21.19 15.39,20.8 17.03,19.32C18.86,17.66 19.5,15 18.56,12.72L18.43,12.46C18.22,12 17.66,11.2 17.66,11.2Z",
            Intro: "Schnelle Einschätzung von Menschenleben in Gefahr, Brandausbreitung und Rauchgasen.",
            Phrases: new[]
            {
                new NotrufPhrase("fire-what", "Brandobjekt & Ausmaß", "Was genau brennt, sehen Sie offene Flammen oder starken Rauch und in welchem Stockwerk befindet sich der Brand?"),
                new NotrufPhrase("fire-people", "Menschenleben in Gefahr", "Befinden sich noch Personen in der Wohnung oder im Gebäude? Ist jemand eingeschlossen?"),
                new NotrufPhrase("fire-staircase", "Rettungsweg prüfen", "Ist das Treppenhaus bereits verraucht? Gehen Sie keinesfalls durch dichten Rauch."),
                new NotrufPhrase("fire-evac", "Anweisung Eigenabsicherung", "Verlassen Sie sofort das Gebäude, schließen Sie alle Türen hinter sich und warnen Sie Nachbarn nur ohne eigene Gefahr."),
                new NotrufPhrase("fire-window", "Bei versperrtem Fluchtweg", "Schließen Sie die Zimmertür, dichten Sie den Türspalt mit feuchten Tüchern ab und machen Sie sich am Fenster bemerkbar.")
            },
            Checklist: new[]
            {
                new NotrufChecklistItem("fire-c1", "Brandobjekt (Wohnung, Dachstuhl, Keller, PKW, Freifläche) bestimmt"),
                new NotrufChecklistItem("fire-c2", "Menschenleben in Gefahr oder vermisste Personen abgeklärt"),
                new NotrufChecklistItem("fire-c3", "Rauchentwicklung im Treppenhaus und Geschosszahl erfragt"),
                new NotrufChecklistItem("fire-c4", "Gefahrstoffe, Gasflaschen oder Ausbreitungsgefahr geprüft"),
                new NotrufChecklistItem("fire-c5", "Verhaltenshinweis (Türen schließen, Gebäude verlassen) erteilt")
            },
            RedFlags: new[]
            {
                new NotrufRedFlag(
                    "Personen im Gebäude oder Rauch im Treppenhaus",
                    "Sofort Menschenrettung priorisieren: Löschzug (HLF + DLK + ELW) sowie RTW/NEF mitalarmieren."),
                new NotrufRedFlag(
                    "Kellerbrand, Dachstuhlbrand oder gemeldete Gefahrstoffe",
                    "Erhöhte Atemschutz- und Wasserversorgung berücksichtigen, frühzeitig Nachalarmierung prüfen.")
            }),

        new NotrufScenario(
            Id: "accident",
            Label: "Unfall / TH",
            ShortLabel: "Unfall / TH",
            AccentHex: "#3B82F6",
            IconData: "M18.92,6.01C18.72,5.42 18.16,5 17.5,5H6.5C5.84,5 5.29,5.42 5.08,6.01L3,12V20A1,1 0 0,0 4,21H5A1,1 0 0,0 6,20V19H18V20A1,1 0 0,0 19,21H20A1,1 0 0,0 21,20V12L18.92,6.01M6.85,7H17.14L18.22,10H5.77L6.85,7M19,17H5V12H19V17M7.5,13A1.5,1.5 0 0,0 6,14.5A1.5,1.5 0 0,0 7.5,16A1.5,1.5 0 0,0 9,14.5A1.5,1.5 0 0,0 7.5,13M16.5,13A1.5,1.5 0 0,0 15,14.5A1.5,1.5 0 0,0 16.5,16A1.5,1.5 0 0,0 18,14.5A1.5,1.5 0 0,0 16.5,13Z",
            Intro: "Abfrage für Verkehrsunfälle und technische Hilfeleistungen mit Fokus auf eingeklemmte Personen.",
            Phrases: new[]
            {
                new NotrufPhrase("acc-loc", "Unfallort & Fahrtrichtung", "Auf welcher Straße, Autobahn oder Kreuzung ist der Unfall passiert und in welcher Fahrtrichtung?"),
                new NotrufPhrase("acc-trapped", "Eingeklemmte Personen", "Sind Personen im Fahrzeug eingeklemmt oder eingeschlossen und können sie das Fahrzeug selbstständig verlassen?"),
                new NotrufPhrase("acc-vehicles", "Beteiligte Fahrzeuge", "Wie viele Fahrzeuge sind beteiligt, handelt es sich um PKW, LKW, Busse oder Zweiräder?"),
                new NotrufPhrase("acc-hazards", "Gefahren an der Unfallstelle", "Treten Betriebsstoffe aus, raucht ein Fahrzeug oder gibt es eine Gefahrgut-Kennzeichnung?"),
                new NotrufPhrase("acc-safety", "Absicherung anweisen", "Ziehen Sie bitte eine Warnweste an, schalten Sie die Warnblinkanlage ein und sichern Sie die Unfallstelle ab.")
            },
            Checklist: new[]
            {
                new NotrufChecklistItem("acc-c1", "Exakte Position inkl. Fahrtrichtung, Anschlussstelle oder Kilometer erfasst"),
                new NotrufChecklistItem("acc-c2", "Anzahl beteiligter Fahrzeuge und Verletzter geklärt"),
                new NotrufChecklistItem("acc-c3", "Eingeklemmte oder eingeschlossene Personen eindeutig abgefragt"),
                new NotrufChecklistItem("acc-c4", "Auslaufende Betriebsstoffe, Brandgefahr oder Gefahrgut geprüft"),
                new NotrufChecklistItem("acc-c5", "Eigensicherung (Warnweste, Rettungsgasse) kommuniziert")
            },
            RedFlags: new[]
            {
                new NotrufRedFlag(
                    "Person eingeklemmt, Fahrzeug auf dem Dach oder LKW/Bus beteiligt",
                    "Technische Rettung (HLF mit Rettungssatz / RW) plus RTW, NEF und Polizei sofort entsenden."),
                new NotrufRedFlag(
                    "Rauchentwicklung am Fahrzeug oder orange Warntafel (Gefahrgut)",
                    "Mindestabstand anweisen, Brandschutz und ggf. GW-G / Gefahrgutkomponente ergänzen.")
            }),

        new NotrufScenario(
            Id: "police",
            Label: "Polizei / Gefahr",
            ShortLabel: "Polizei",
            AccentHex: "#2563EB",
            IconData: "M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1M12,7C12.55,7 13,7.45 13,8V12C13,12.55 12.55,13 12,13C11.45,13 11,12.55 11,12V8C11,7.45 11.45,7 12,7M11,15H13V17H11V15Z",
            Intro: "Ruhige Lagesicherung bei Gefahrenlagen, Gewalt, Bedrohung oder Verkehrsstörungen.",
            Phrases: new[]
            {
                new NotrufPhrase("pol-safe", "Sicherheit des Anrufers", "Sind Sie aktuell an einem sicheren Ort? Bringen Sie sich bitte zuerst aus der unmittelbaren Gefahrenzone."),
                new NotrufPhrase("pol-suspect", "Täterstatus klären", "Ist die beteiligte Person noch vor Ort oder geflüchtet? In welche Richtung entfernt sie sich?"),
                new NotrufPhrase("pol-weapons", "Gefährliche Gegenstände", "Haben Sie Waffen oder gefährliche Gegenstände gesehen und sind Personen verletzt?"),
                new NotrufPhrase("pol-desc", "Personen- oder Fahrzeugbeschreibung", "Können Sie Kleidung, Aussehen oder ein Kennzeichen nennen, ohne sich selbst in Gefahr zu bringen?"),
                new NotrufPhrase("pol-close", "Abschluss & Abstand", "Streifenwagen sind auf dem Weg. Halten Sie bitte sicheren Abstand und greifen Sie nicht selbst ein.")
            },
            Checklist: new[]
            {
                new NotrufChecklistItem("pol-c1", "Genauer Einsatzort und aktuelle Sicherheit des Anrufers geklärt"),
                new NotrufChecklistItem("pol-c2", "Geklärt, ob Täter noch vor Ort oder auf der Flucht ist"),
                new NotrufChecklistItem("pol-c3", "Waffen, Bedrohungslage oder verletzte Personen abgefragt"),
                new NotrufChecklistItem("pol-c4", "Kurze Beschreibung (Person, Fahrzeug, Fluchtrichtung) notiert"),
                new NotrufChecklistItem("pol-c5", "Klaren Hinweis zur Eigensicherung gegeben")
            },
            RedFlags: new[]
            {
                new NotrufRedFlag(
                    "Täter noch vor Ort, aktive Gewalt oder Waffen sichtbar",
                    "Mehrere Funkstreifenwagen priorisiert entsenden. Rettungsdienst nur in gesicherten Bereitstellungsraum."),
                new NotrufRedFlag(
                    "Anrufer kann nicht frei sprechen",
                    "Kurze Ja/Nein-Fragen nutzen, Adresse ruhig bestätigen und Eigensicherung in den Vordergrund stellen.")
            })
    };
}