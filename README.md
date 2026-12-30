# war-room

Static pages for ten sports model dashboards and one Hub: https://mahatchandra.github.io/war-room/

- `hub.html`, `<sport>.html` and `ui/` are the templates. Data updates never touch them.
- `s/<sport>/` and `data/` hold the latest picks. Scheduled runs replace only these files.
- Scores refresh in the browser every 15 seconds during games from ESPN's public scoreboard. Times show in your own time zone.

Projections only. Not betting or financial advice.
