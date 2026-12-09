# CADKit (`CADKit-General.App`) — Projektdokumentation (`Docs.md`)

**Stand:** Dezember 2026  
**Organisation / Betreiber:** Noel Binder (`nbi-dev` / `NBI-CADKit`)  
**Repository:** `nbi-dev/CADKit-General.App` (Public, MIT-Lizenz)

---

## 1\. Was ist `CADKit-General.App` und was wird auf GitHub veröffentlicht?

`CADKit-General.App` ist das zentrale Web-Portal und die gemeinsame Basis-Anwendung (Next.js / TypeScript / Tailwind CSS) für **CADKit** – eine unabhängige, nicht-kommerzielle Web-Plattform mit externen Planungs- und Rechenwerkzeugen für das Leitstellenspiel **Rescue Operator** (NORDX Studios eGbR).

Auf GitHub im Repository `nbi-dev/CADKit-General.App` wird **kein Spiel-Client, kein Bot, kein Skript und kein geheimes Server-Material** veröffentlicht. Stattdessen enthält das Repository den öffentlichen Code und die Dokumentation des eigenständigen Begleitportals:

* **Startseite / Hub (`/`)**: Erklärt den Zweck von CADKit, führt direkt in die Werkzeuge, zeigt interaktive Vorschauen (90-%-Polygon-Check, Insolvenz-Stresstest, Schlauch & Module, geplante Self-Hosted-API-Idee) und stellt die Grundprinzipien sowie rechtliche Hinweise bereit.  
* **Werkzeug 1 – CADKit Map (`/map`)**: Realbau-GIS-Ansicht zur Flächenprüfung gegen das 90-%-Flächenbudget, zum Abgleich realer OpenStreetMap-Wachenstandorte (inkl. Meldevorlage) sowie für Fahrzeit-Isochronen inklusive FF-Ausrückzeit.  
* **Werkzeug 2 – CADKit Calc (`/calc`)**: Finanz- und Ausrüstungsrechner für Tagesunterhalt, Kreditraten, Abstand zum `-50.000 €`\-Insolvenzlimit, Doppelleitungs-Schlauchreichweite sowie Modulslot-Prüfungen (z. B. GW-G).  
* **Eigenständige Informations- & Rechtstextseiten**: Eigene Seiten/Routen für Impressum (`/impressum`) und Datenschutz (`/datenschutz`) sowie ein direkter Sprung zu den Grundprinzipien.  
* **Projekt- & Lizenzdateien**: `README.md`, `.gitignore`, `LICENSE` (MIT License) und diese `Docs.md` als zentrale Projektübersicht.

---

## 2\. Aktueller Projektstand

* **GitHub-Repository angelegt:** Das öffentliche Repository `nbi-dev/CADKit-General.App` wurde mit `README.md`, `.gitignore` und `LICENSE` (MIT) initialisiert.  
* **Marken- & Design-Grundlage erarbeitet:** Auf Basis einer Produkt-/Markt-/AGB-Analyse zu *Rescue Operator* sowie einer UI-/Designsprachen-Auswertung (inklusive Screenshots) ist der visuelle Kurs auf ein ruhiges, augenschonendes Dark-Mode-Interface im Apple-Stil für den Zweitmonitor ausgerichtet – mit eigenständigem CADKit-Branding und klarer Abgrenzung.  
* **Erster Prototyp & Korrekturschleife:** Ein erster Next.js-Entwurf wurde bereits generiert; die aktuelle Überarbeitung fokussiert eine echte Dark-Mode-Kartenansicht im Hero (Berlin, drei Sektoren, große Einsatzstandorte), flüssige Übergangs- und Interaktionsanimationen, eigene Seiten für Impressum und Datenschutz sowie den Austausch veralteter Logo-Stände.  
* **Noch offen / Nächste Schritte:** Nach der UI-Korrekturschleife folgen manuelle UI-Feinjustierungen, die Anbindung realer OpenStreetMap-/Routing-Dienste (z. B. über Docker) sowie die Stichproben-Pflege aktueller In-Game-Werte aus dem Spiel.

---

## 3\. Zweck und Kernmodule von CADKit

CADKit löst konkrete Planungs- und Rechenaufgaben **außerhalb** des eigentlichen Spiels:

* **90-%-Polygon-Flächenbudget-Prüfer**: Hilft beim Realbau von Einsatzgebieten, damit gezeichnete Polygone nicht versehentlich unter 90 % des jeweiligen Stufen-Flächenbudgets fallen (was im Spiel zum dauerhaften Ausschluss aus Ranglisten führen kann).  
* **OSM-Wachen-Auditor**: Unterstützt den Abgleich realer Wachenstandorte (`fire_station`, `ambulance_station`, `police`, `hospital`) auf Basis von OpenStreetMap und bereitet Angaben (Name, Adresse, Koordinaten) für Support-Meldungen fehlender Bauplätze vor.  
* **Fahrzeit-Isochronen**: Visualisiert Erreichbarkeitszonen auf dem Straßennetz inklusive Zuschlag für feste Ausrückzeiten (z. B. bei Freiwilligen Feuerwehren).  
* **Insolvenz- & Tageskosten-Stresstest**: Berechnet laufende Tageskosten (Wachen, Fahrzeuge, Personal, Krankenhäuser wie das Stufe-1-Krankenhaus mit `15.000 €/Tag` Unterhalt), Kreditraten, den 3-Tage-Ruhemodus, Organisationsboni (`+15 %` / `+30 %`) sowie den Puffer bis zum `-50.000 €`\-Sperrlimit.  
* **Schlauch- & Modulslot-Konfigurator**: Rechnet Schlauchreichweiten nach der Doppelleitungs-Regel (halbe Gesamtlänge) und prüft Modulslot-Grenzen (wie das 2-Slot-Limit beim GW-G).  
* **Spätere Option (v2 – Self-Hosted API Companion)**: Ein optionales Open-Source-Docker-Setup zum Selbstbetrieb für Nutzer mit eigenem Read-Only-Player-API-Token – ohne zentrale Speicherung fremder Tokens.

---

## 4\. Rechtliche Leitplanken, Datenschutz und Compliance

* **Unabhängigkeit:** CADKit ist ein unabhängiges, nicht-kommerzielles Community-Projekt und steht in keiner geschäftlichen, technischen oder offiziellen Verbindung zur NORDX Studios eGbR oder dem Spiel *Rescue Operator*. Es ist keine offizielle Anwendung des Anbieters.  
* **Keine Werbung, keine Paywall:** Das Projekt ist kostenlos, werbefrei und ohne Gewinnabsicht konzipiert (im Einklang mit dem Verbot kommerzieller Nutzung in den API-Bedingungen).  
* **Kein Eingriff in das Spiel:** Keine Browser-Extensions, Userscripte, Auto-Alarmierer, DOM-Manipulationen oder das Auslesen nicht freigegebener interner Schnittstellen.  
* **Zero-Login & lokale Daten:** Kein Konto erforderlich; Benutzereinstellungen und Rechenstände verbleiben lokal im Browser (`localStorage`), ohne Tracking- oder Werbe-Cookies.  
* **Geodaten-Lizenz (ODbL):** Kartendaten und Geodaten aus OpenStreetMap unterliegen der Open Database License (ODbL 1.0) und erfordern die korrekte Namensnennung (`© OpenStreetMap-Mitwirkende`).

---

## 5\. Betreiber- und Kontaktangaben (aus dem Lebenslauf)

* **Verantwortlich:** Noel Binder  
* **Anschrift:** Nordwall 13, 59269 Beckum  
* **Support-E-Mail:** `support-ck@ik.me`  
* **Weitere Kontaktadresse:** `nbi@ik.me`  
* **Telefon:** `01590 6716841`  
* **Portfolio / Website:** `bn6qmdckirx.infomaniak.site`