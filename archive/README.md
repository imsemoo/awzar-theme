# AWZAR public theme

R4.4 is the approved visual baseline. The runtime needs only Python 3.10+ and this directory. From the project root run `python -B archive/site_app.py`, then open http://127.0.0.1:4187/. Stop with Ctrl+C. Serve through the application only. Keep templates and editorial JSON outside the public asset directory.

## Editing

- Edit UTF-8 `content/records.json` for the 22 existing records. Stable keys match URL stems. For example, changing `person-philip.title` updates bound mentions on the home page, the record, the directory and search on refresh. Keep source quotations and legal classifications under editorial review.
- Edit `content/pages/<slug>.json` for page copy grouped by section. Keep field names and references such as `{{event-gaza.title}}` intact. Text is escaped. Metadata changes are picked up on the next request. Restart for Python changes or newly added asset paths.
- Directory rows and facets come from records. Search order uses the order field. The search excerpts and detail layouts use individual templates in templates/results and templates/pages. Short labels, evidence markup, source links, media variants, editorial selections and some counts are curated in these templates. Changing a relationship requires reviewing related links and excerpts. Adding a record currently needs both templates, a JSON page and a records entry. This is not an authoring dashboard.
- Run `python -B archive/test_site.py` against the approved fixture. The comparison intentionally detects future editorial changes. It needs the adjacent awzar-r44 snapshot.
- Build a static preview with `python -B archive/export_pages.py ../awzar-preview` in a separate output folder. Serve the result with `python -m http.server 4188 --bind 127.0.0.1 --directory ../awzar-preview`. The desk is at `/desk/` and the public site is at `/`. The 404 base is configured for the GitHub Pages project path.
