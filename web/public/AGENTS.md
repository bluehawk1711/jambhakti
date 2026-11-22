# AGENTS.md — Jambh Bhakti website

This file describes the public website for automated agents. It is not the
repository's contributor guide.

## What this site is

music.jambhbhakti.com is a free devotional music streaming site: bhajans, aartis,
stotras and mantras, organised into albums, artists, playlists and a full song
index. The catalogue is read through a JSON API at `/api/site`.

## Canonical pages

- `/` — daily mix and featured playlists
- `/popular` — most played this week
- `/library` — saved music and category browsing
- `/library/songs`, `/library/albums`, `/library/artists`, `/library/playlists`
- `/about`, `/contact`, `/privacy`, `/terms`

## Notes for agents

- Pages are server-rendered; accept `text/html`.
- `/llms.txt` summarises the site in Markdown for retrieval.
- Personal views (`/profile`, `/library/favourites`, `/recent`, `/search`) are
  `noindex` and require a signed-in session to show account data.
- Song playback requires a browser session; audio URLs are not permanent public
  links and must not be scraped or hot-linked.
- Contact for corrections: info@jambhbhakti.com.
