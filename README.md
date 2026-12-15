# Entwicklungsanleitung – Lokale Einrichtung und Erweiterung des Projekts

## 1. Überblick über den Entwicklungs- und Deployment-Prozess

Dieses Projekt verwendet einen Git-basierten Entwicklungsworkflow mit automatisierter CI/CD-Pipeline.

Es gibt drei zentrale Branch-Typen:

| Branch | Zweck |
|---|---|
| `main` | Integration und Prüfung neuer Features. Löst die CI/CD-Pipeline aus. |
| `feature/*` | Entwicklung neuer Funktionen und Erweiterungen. |
| `release` | Enthält ausschliesslich den fertigen, deploybaren Anwendungscode. Wird automatisch durch die CI/CD-Pipeline aktualisiert und von Render veröffentlicht. |

### Workflow im Überblick

1. Repository von GitHub klonen.
2. Neuen Feature-Branch auf Basis von `main` erstellen.
3. Backend und Frontend lokal einrichten.
4. Neue Funktionen entwickeln und lokal testen.
5. Änderungen committen und auf GitHub pushen.
6. Pull Request von Feature-Branch nach `main` erstellen.
7. Code Review durchführen und Pull Request mergen.
8. CI/CD-Pipeline wird durch den Merge in `main` gestartet.
9. CI/CD baut und prüft die Anwendung und aktualisiert den `release`-Branch.
10. Render erkennt die Aktualisierung des `release`-Branches und veröffentlicht automatisch die neue Version.

**Wichtig:** Niemals direkt auf `main` oder `release` entwickeln oder pushen. Der `release`-Branch ist kein Entwicklungsbranch, sondern enthält ausschliesslich die fertige Anwendung für den Produktivbetrieb.

---

## 2. Voraussetzungen

Für die lokale Entwicklung werden folgende Tools benötigt:

- Git
- Python (passende Projektversion)
- Node.js und npm
- Angular CLI
- Ein Code-Editor, beispielsweise Visual Studio Code
- Zugriff auf das GitHub-Repository

Installation und Versionsprüfung:

```bash
git --version
python --version
node --version
npm --version
```

Falls Angular CLI noch nicht installiert ist:

```bash
npm install -g @angular/cli
```

---

## 3. Repository klonen

Zunächst das GitHub-Repository lokal herunterladen.

```bash
git clone https://github.com/zhaw-iefe/iefe-tools.git
```

Anschliessend in das Projektverzeichnis wechseln:

```bash
cd REPOSITORY
```

Den aktuellen Stand von `main` herunterladen:

```bash
git checkout main
git pull origin main
```

---

## 4. Feature-Branch erstellen

Für jede neue Funktion oder Erweiterung wird ein eigener Feature-Branch erstellt.

Der Feature-Branch wird immer auf Basis des aktuellen `main` erstellt.

```bash
git checkout main
git pull origin main
git checkout -b feature/name-des-features
```

Beispiele:

```bash
git checkout -b feature/th-diagram
git checkout -b feature/R512a
```

**Wichtig:**

- Jedes neue Feature erhält einen eigenen Branch.
- Keine direkte Entwicklung auf `main`.
- Keine direkte Entwicklung auf `release`.
- Der Feature-Branch dient ausschliesslich der Entwicklung und dem Testen.

---

# 5. Backend einrichten

Das Backend basiert auf Python und wird in einer eigenen virtuellen Umgebung ausgeführt.

In das Backend-Verzeichnis wechseln:

```bash
cd backend
```

### 5.1 Virtuelle Umgebung erstellen

Eine virtuelle Python-Umgebung erstellen:

```bash
python -m venv venv
```

Dadurch werden die Python-Abhängigkeiten vom globalen Python-System getrennt.

### 5.2 Virtuelle Umgebung aktivieren

**Windows (PowerShell):**

```powershell
.\venv\Scripts\Activate.ps1
```

**Windows (CMD):**

```cmd
venv\Scripts\activate.bat
```

**macOS / Linux:**

```bash
source venv/bin/activate
```

Nach erfolgreicher Aktivierung erscheint normalerweise `(venv)` am Anfang der Kommandozeile.

### 5.3 Requirements installieren

Die benötigten Python-Pakete werden über die `requirements.txt` installiert.

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Falls neue Python-Abhängigkeiten hinzugefügt werden, muss die `requirements.txt` entsprechend aktualisiert werden.

### 5.4 Backend starten

Das Backend wird mit Uvicorn gestartet. Dazu in Ordner "backend/app" wechseln und die Zeile unten ausführen:

```bash
uvicorn main:app --reload
```

Dabei gilt:

- `main`: Python-Datei `main.py`
- `app`: FastAPI-Anwendungsinstanz innerhalb dieser Datei
- `--reload`: Startet den Server bei Codeänderungen automatisch neu.


Das Backend ist anschliessend standardmässig unter folgender Adresse erreichbar:

```text
http://127.0.0.1:8000
```

Die FastAPI-Dokumentation ist normalerweise verfügbar unter:

```text
http://127.0.0.1:8000/docs
```

---

# 6. Frontend einrichten

Das Frontend basiert auf Angular.

Ein neues Terminal öffnen und in das Frontend-Verzeichnis wechseln:

```bash
cd frontend
```

### 6.1 Abhängigkeiten installieren

Die benötigten Node.js-Pakete werden anhand der `package.json` installiert.

```bash
npm install
```

Falls eine `package-lock.json` vorhanden ist, kann alternativ für eine reproduzierbare Installation verwendet werden:

```bash
npm ci
```

### 6.2 Angular-Anwendung starten

Das Frontend lokal starten:

```bash
ng serve
```

Alternativ:

```bash
npm start
```

Voraussetzung dafür ist, dass in der `package.json` ein entsprechendes Startskript definiert ist.

Die Angular-Anwendung ist standardmässig erreichbar unter:

```text
http://localhost:4200
```

### 6.3 Frontend-Entwicklung

Änderungen am Angular-Code werden während der lokalen Entwicklung automatisch erkannt und neu kompiliert.

Bei Erweiterungen ist darauf zu achten, dass:

- bestehende Komponenten weiterhin funktionieren,
- neue Services und Komponenten sauber integriert werden,
- API-Aufrufe korrekt mit dem Backend kommunizieren,
- keine unnötigen Änderungen an bestehenden Funktionen vorgenommen werden.

---

# 7. Feature entwickeln und lokal testen

Nach der Einrichtung können die gewünschten Erweiterungen implementiert werden.

Dabei sollten folgende Punkte berücksichtigt werden:

1. Bestehende Projektstruktur beachten.
2. Neue Funktionen möglichst modular implementieren.
3. Bestehende Funktionalitäten nicht unbeabsichtigt verändern.
4. Backend und Frontend gemeinsam testen.
5. API-Schnittstellen auf korrekte Kommunikation prüfen.
6. Vorhandene Tests ausführen und gegebenenfalls neue Tests ergänzen.
7. Sicherstellen, dass keine Entwicklungs- oder Testdaten versehentlich in den Produktivbetrieb übernommen werden.

Vor dem Push sollte die Anwendung lokal vollständig getestet werden.

---

# 8. Änderungen committen und auf GitHub pushen

Wenn die Entwicklung abgeschlossen ist, werden die Änderungen zunächst auf dem eigenen Feature-Branch gespeichert.

Den aktuellen Status prüfen:

```bash
git status
```

Alle relevanten Änderungen zum Commit hinzufügen:

```bash
git add .
```

Commit erstellen:

```bash
git commit -m "feat: Beschreibung der Erweiterung"
```

Beispiele:

```bash
git commit -m "add: th-diagram"
git commit -m "add: R512a"
git commit -m "refactor: improve dashboard structure"
```


Feature-Branch auf GitHub pushen:

```bash
git push -u origin feature/name-des-features
```

Damit sind die Änderungen auf GitHub verfügbar.

---

# 9. Pull Request erstellen und mergen

Nach dem Push wird auf GitHub ein Pull Request erstellt.

**Pull Request konfigurieren:**

- Source Branch: `feature/name-des-features`
- Target Branch: `main`

Der Pull Request muss also immer von einem Feature-Branch nach `main` gehen.

### Vor dem Merge prüfen

- Ist die Implementierung abgeschlossen?
- Funktionieren Backend und Frontend?
- Wurden die relevanten Tests ausgeführt?
- Sind alle benötigten Abhängigkeiten dokumentiert?
- Sind keine Zugangsdaten oder Secrets im Code enthalten?
- Ist der Code Review abgeschlossen?
- Sind die CI-Prüfungen erfolgreich?

Erst nach erfolgreicher Prüfung wird der Pull Request gemergt.

**Wichtig: Der Pull Request darf niemals direkt nach `release` gemergt werden.**

---

# 10. CI/CD-Pipeline und automatisierter Release-Prozess

Der Merge eines Pull Requests in `main` ist der Auslöser für die automatisierte CI/CD-Pipeline.

Die Pipeline übernimmt die Prüfung, den Build und die Übertragung der fertigen Anwendung.

### Ablauf der CI/CD-Pipeline

**Schritt 1 – Trigger**

Ein Pull Request wird nach erfolgreicher Prüfung in `main` gemergt.

Dadurch wird die CI/CD-Pipeline automatisch gestartet.

**Schritt 2 – Codeprüfung**

Die Pipeline führt die definierten Prüfungen aus, beispielsweise:

- Installation der Backend-Abhängigkeiten
- Backend-Tests
- Frontend-Abhängigkeiten installieren
- Frontend-Build
- Frontend-Tests
- Weitere definierte Qualitäts- und Sicherheitsprüfungen

**Schritt 3 – Build**

Wenn alle erforderlichen Prüfungen erfolgreich sind, wird die Anwendung gebaut.

Es wird ausschliesslich der geprüfte Stand von `main` verwendet.

**Schritt 4 – Release-Branch aktualisieren**

Die CI/CD-Pipeline überträgt den fertigen und gebauten Anwendungscode auf den Branch `release`.

Der `release`-Branch enthält somit ausschliesslich die für den Produktivbetrieb vorgesehene Version.

**Schritt 5 – Automatisches Deployment durch Render**

Render überwacht den `release`-Branch.

Sobald die CI/CD-Pipeline diesen Branch erfolgreich aktualisiert hat, erkennt Render die neue Version und startet automatisch den Deployment-Prozess.

Die neue Anwendungsversion wird anschliessend veröffentlicht.

### Wichtige Trennung der Branches

| `main` | `release` |
|---|---|
| Entwicklungsintegration | Produktivversion |
| Enthält gemergte Features | Enthält fertige Anwendung |
| Ausgangspunkt für CI/CD | Ausgangspunkt für Render |
| Nicht direkt veröffentlicht | Wird automatisch veröffentlicht |

**Grundregel:** Ein erfolgreicher Merge nach `main` bedeutet noch nicht, dass die Anwendung veröffentlicht wurde. Erst nach erfolgreicher CI/CD-Ausführung und erfolgreichem Deployment durch Render ist die neue Version produktiv verfügbar.

---

# 11. Nach dem erfolgreichen Deployment

Nach dem Deployment sollte die neue Version geprüft werden.

Empfohlene Kontrollen:

- Ist die Anwendung erreichbar?
- Funktionieren Frontend und Backend?
- Sind die API-Endpunkte erreichbar?
- Funktionieren die neu entwickelten Features?
- Gibt es Fehler in den Render-Logs?
- Ist die neue Version tatsächlich aktiv?

Erst wenn diese Prüfungen erfolgreich abgeschlossen sind, gilt die Erweiterung als vollständig veröffentlicht.

---

# 12. Übersicht – Kompletter Entwicklungsworkflow

Die folgende Befehlsübersicht zeigt den typischen Ablauf für eine neue Erweiterung.

```bash
# 1. Repository aktualisieren
git checkout main
git pull origin main

# 2. Feature-Branch erstellen
git checkout -b feature/name-des-features

# 3. Backend einrichten
cd backend
python -m venv venv

# Windows PowerShell
.\venv\Scripts\Activate.ps1

# macOS / Linux
# source venv/bin/activate

pip install -r requirements.txt

# Backend starten
uvicorn main:app --reload

# 4. In einem zweiten Terminal Frontend starten
cd frontend
npm install
ng serve

# 5. Änderungen committen und pushen
git add .
git commit -m "feat: Beschreibung der Erweiterung"
git push -u origin feature/name-des-features

# 6. Auf GitHub Pull Request erstellen:
# feature/name-des-features -> main

# 7. Nach erfolgreichem Review und Merge:
# CI/CD startet automatisch
# CI/CD prüft und baut die Anwendung
# CI/CD aktualisiert den release-Branch
# Render erkennt release und deployt automatisch
```

---

# 13. Zentrale Entwicklungsregeln

Für eine saubere und stabile Weiterentwicklung des Projekts gelten folgende verbindliche Regeln:

1. **Nie direkt auf `main` entwickeln.**
2. **Nie direkt auf `release` entwickeln oder pushen.**
3. Jedes Feature wird in einem eigenen Feature-Branch entwickelt.
4. Feature-Branches basieren auf dem aktuellen Stand von `main`.
5. Änderungen werden lokal getestet, bevor sie gepusht werden.
6. Jede Erweiterung wird über einen Pull Request nach `main` integriert.
7. Der Merge nach `main` startet die CI/CD-Pipeline.
8. Nur erfolgreich geprüfter und gebauter Code wird auf `release` übertragen.
9. Render veröffentlicht ausschliesslich den Stand von `release`.
10. Der `release`-Branch darf keine unfertigen Features oder Entwicklungsstände enthalten.

**Ziel dieses Workflows:** Eine klare Trennung zwischen Entwicklung, Integration und Produktivbetrieb. Dadurch wird sichergestellt, dass ausschliesslich geprüfte und fertige Anwendungsversionen automatisch veröffentlicht werden.


This project is licensed under the MIT License. See the LICENSE file for details.

Copyright (c) 2026 ZHAW IEFE