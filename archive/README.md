# AWZAR public theme

R4.4 is the approved visual baseline. The runtime needs only Python 3.10+ and this directory. From the project root run `python -B archive/site_app.py`, then open http://127.0.0.1:4187/. Stop with Ctrl+C. Serve through the application only. Keep templates and editorial JSON outside the public asset directory.

## Editing

- Edit UTF-8 `content/records.json` for the 22 existing records. Stable keys match URL stems. For example, changing `person-philip.title` updates bound mentions on the home page, the record, the directory and search on refresh. Keep source quotations and legal classifications under editorial review.
- Update shared closing copy in `content/footer.json` and link groups in `templates/footer.html`. The renderer resolves home fragments, the local return target and the current page. The common engraving lives in `public/assets/ink/engraving.svg`.
- Edit `content/pages/<slug>.json` for page copy grouped by section. Keep field names and references such as `{{event-gaza.title}}` intact. Text is escaped. Metadata changes are picked up on the next request. Restart for Python changes or newly added asset paths.
- Directory rows and facets come from records. Search order uses the order field. The search excerpts and detail layouts use individual templates in templates/results and templates/pages. Short labels, evidence markup, source links, media variants, editorial selections and some counts are curated in these templates. Changing a relationship requires reviewing related links and excerpts. Adding a record currently needs both templates, a JSON page and a records entry. This is not an authoring dashboard.
- Run `python -B archive/test_site.py` against the approved fixture. The comparison intentionally detects future editorial changes. It needs the adjacent awzar-r44 snapshot.
- Build a static preview with `python -B archive/export_pages.py ../awzar-preview` in a separate output folder. Serve the result with `python -m http.server 4188 --bind 127.0.0.1 --directory ../awzar-preview`. The desk is at `/desk/` and the public site is at `/`. The 404 base is configured for the GitHub Pages project path.

## G3 Signature

The public archive uses the second identity study. Local fonts, their OFL notices, seals and the public-domain Baghdad illustrations are under `public/assets/ink`. Keep the image credit links in the record templates. The earlier R4.4 folder is an immutable comparison fixture. The regression suite still checks the status key and editorial content in the rendered HTML.

`templates/signature.html` reads the state definitions from the methodology page. The shared dialog in `assets/ink.js` only enhances standalone labels. Keep a label under an existing link noninteractive. For new guided image stops use `templates/tour.html` with values in percent and use the document route as its key. Test the full-image fallback with JavaScript disabled. No publication or dashboard migrations are required to render the archive.

## Interior signature

The six SVG engravings live in templates/covers. Reference each by its cover token on the shelf, in the readings list and in its own volume. The renderer accepts only the keys in COVERS. Use full impressions beside the assessed fact, reversed artwork against ink, and the small symbol in dense rows.

The assessment field in content/records.json controls both catalog and search. For a person it refers to the link to the event, for an event to the reported count. Documents carry no blanket grade. Check the detail page evidence and the fixed reference before changing any grade. Run the fixture suite after editing a record. The desk uses the same local type assets but retains its separate editorial states.
