# war-room

Static pages for ten sports model dashboards and one Hub: https://mahatchandra.github.io/war-room/

- `hub.html`, `<sport>.html` and `ui/` are the templates. Data updates never touch them.
- `s/<sport>/` and `data/` hold the latest picks. Scheduled runs replace only these files.
- Live games on screen refresh about every 12 seconds and scoreboards every 15 to 30, from ESPN's public scoreboard. Times show in your own time zone.

Projections only. Not betting or financial advice.
