# Overload

Persoonlijk trainingslogboek voor op je iPhone. Je logt je sets, ziet per oefening wat je vandaag moet halen en houdt je voortgang bij.

De app is een gewone website zonder server. Al je workouts staan alleen op je eigen telefoon en komen nooit in deze repository.

## Op je iPhone zetten

1. Open de link van de app in Safari.
2. Tik op Deel en kies Zet op beginscherm.
3. Open de app voortaan via het icoon. De app op je beginscherm heeft een eigen opslag, los van Safari.

## Iets aanpassen

| Wat | Waar |
| --- | --- |
| Rekenregels voor doelen, warming up en records | `js/logic.js` |
| Schermen en knoppen | `js/app.js` |
| Kleuren en vormgeving | `css/app.css` |
| Eigen templates en extra oefeningen | `data/seed.js` |
| Oefeningenlijst | `data/exercises.js`, gemaakt met `tools/build_exercises.py` |

Verhoog bij elke wijziging `VERSION` in `sw.js`. De app meldt dan zelf dat er een nieuwe versie is.

Rekenregels testen: `npm test`

## Bronnen

* Trainingsregels: hoofdstuk 2 van Protocols van Andrew Huberman, in eigen woorden verwerkt. In de app staat bij Instellingen welke regels uit het boek komen en welke eigen aanvullingen zijn.
* Oefeningen: [free-exercise-db](https://github.com/yuhonas/free-exercise-db), publiek domein, aangevuld met eigen oefeningen.
* Lettertype: Archivo, SIL Open Font License.
