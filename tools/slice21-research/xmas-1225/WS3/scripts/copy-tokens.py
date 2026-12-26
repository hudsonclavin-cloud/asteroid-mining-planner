#!/usr/bin/env python3
"""python3 copy-tokens.py <layout folder with token-widths.tsv> <out.tsv>

The list of copy tokens of the WS3 prototype (dispatch section 4 wording rule): for each token its location, what it
has to say in plain meaning (NOT wording), the values the page prints after it, and the room it has at a 382 px
viewport as measured by layout.mjs (box width in px, font size, characters that fit on one line at that font).
The meanings are written here by hand; the widths are read from the measurement, never typed."""
import csv, sys

folder, out = sys.argv[1], sys.argv[2]
MEANING = {
    '[[COPY-WS3-01]]': ('porkchop page, Grid panel: label of the first date input (#porkchop-departure-from)', 'names the first departure date of the range', '(none)'),
    '[[COPY-WS3-02]]': ('porkchop page, Grid panel: label of the second date input (#porkchop-departure-to)', 'names the last departure date of the range', '(none)'),
    '[[COPY-WS3-03]]': ('porkchop page, Grid panel: the button (#porkchop-departure-reset)', 'returns the page to the default range', '(none)'),
    '[[COPY-WS3-04]]': ('refusal line: beside the inputs, and in the plot\'s place when the URL carried it', 'the value given is not a calendar date in YYYY-MM-DD form', 'from=<as typed> or to=<as typed>'),
    '[[COPY-WS3-05]]': ('refusal line (same two places)', 'the first date is not before the last date', 'from=<date> to=<date>'),
    '[[COPY-WS3-06]]': ('refusal line (same two places)', 'the date is before the first date the loaded data allows', 'from=<date> (or to=<date>) first=<first date of the data>'),
    '[[COPY-WS3-07]]': ('refusal line (same two places)', 'the date is after the last departure date the loaded data allows', 'to=<date> (or from=<date>) last=<last valid date of the data>'),
    '[[COPY-WS3-08]]': ('refusal line (same two places)', 'the range is shorter than the minimum span', 'days=<span in days> minimum=60'),
    '[[COPY-WS3-09]]': ('porkchop page, Grid panel, under the inputs (.porkchop-pin-cleared)', 'the pinned cell was cleared because its departure date is outside the new range', 'departure=<date of the cleared cell>'),
    '[[COPY-WS3-10]]': ('porkchop page, in the plot\'s place (.porkchop-range-refused), above the refusal lines', 'no grid was computed for the range in the address', '(none)'),
    '[[COPY-WS3-11]]': ('porkchop page, Grid panel, under a refused edit', 'the edit was refused; the grid on screen is still the earlier range', 'from=<date> to=<date> of the range in effect'),
    '[[COPY-LOCK9-01]]': ('porkchop plot, grid extremes, under the lowest C3 (.porkchop-lowest-c3-accuracy)', 'LOCK-9: the grid\'s departure step, and that the date of the lowest C3 is accurate only to half a step', 'step=<days, 3 decimals> d half=<days, 3 decimals> d'),
}
PROPOSED = [
    ('[[COPY-WS3-12]]', 'NOT in the prototype. Catalog footer, src/v2/app/catalog-list/honesty-disclosure.ts:30-35 (inventory R24)', 'today the footer says the porkchop grid ends 2040-01-01; once the range is page state that sentence is true only of the default range', '(a ruling, then wording)'),
]
rows = list(csv.DictReader(open(f'{folder}/token-widths.tsv'), delimiter='\t'))
with open(out, 'w', newline='') as fh:
    w = csv.writer(fh, delimiter='\t', lineterminator='\n')
    w.writerow(['token', 'where', 'plain_meaning_not_wording', 'values_printed_after_it', 'box_px_at_382', 'font_px', 'chars_per_line_at_382', 'longest_line_seen', 'longest_line_chars', 'lines_it_took', 'states_measured'])
    for token, (where, meaning, values) in MEANING.items():
        hits = [r for r in rows if r['token'] == token]
        if not hits:
            w.writerow([token, where, meaning, values, 'NOT MEASURED', '', '', '', '', '', ''])
            continue
        narrow = min(hits, key=lambda r: float(r['box_px']))
        longest = max(hits, key=lambda r: len(r['text']))
        per_line = int(narrow['chars_per_line'])
        lines = -(-len(longest['text']) // per_line)
        w.writerow([token, where, meaning, values, narrow['box_px'], narrow['font_px'], per_line, longest['text'], len(longest['text']), lines, ' '.join(sorted({r['state'] for r in hits}))])
    for token, where, meaning, values in PROPOSED:
        w.writerow([token, where, meaning, values, 'not measured (no such element yet)', '', '', '', '', '', ''])
print('wrote', out)
