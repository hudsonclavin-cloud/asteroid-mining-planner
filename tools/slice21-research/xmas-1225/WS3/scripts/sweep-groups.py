#!/usr/bin/env python3
"""python3 sweep-groups.py <prefix>   (reads <prefix>-by-label.tsv, writes <prefix>-by-group.tsv)

The truth sweep's by-label table summed into the label groups the report quotes. Every label must fall into a
group, or the script stops; the last row is the total and must equal the sweep's own total."""
import csv, sys

def group(label):
    for start, name in (
        (('page outcome', 'URL left', 'input:', 'second route', 'no plot', 'no extremes'), 'Inputs, URL, page outcome, first and last column, pages with no grid'),
        (('span sentence',), 'Span sentence'), (('sampling grid',), 'Sampling grid'), (('axis',), 'Axis'), (('LOCK-9',), 'LOCK-9 line'),
        (('lowest C3', 'highest C3'), 'Lowest and highest C3'), (('filter notice',), 'Filter notices and the support filter'),
        (('near-zero',), 'Near-zero notice'), (('caption',), 'Caption'), (('contours',), 'Contours'), (('encounter curve',), 'Encounter curve'),
        (('pinned cell',), 'Pinned cell'),
    ):
        if label.startswith(start): return name
    raise SystemExit('ungrouped label: ' + label)

prefix = sys.argv[1]
cols = ('checks', 'match', 'match-none', 'MISMATCH', 'absent', 'n/a')
groups, order = {}, []
for row in csv.DictReader(open(prefix + '-by-label.tsv'), delimiter='\t'):
    name = group(row['label'])
    if name not in groups: groups[name] = [0] * len(cols); order.append(name)
    for i, c in enumerate(cols): groups[name][i] += int(row[c])
total = [sum(groups[n][i] for n in order) for i in range(len(cols))]
with open(prefix + '-by-group.tsv', 'w') as out:
    out.write('label_group\t' + '\t'.join(cols) + '\n')
    for n in order: out.write(n + '\t' + '\t'.join(map(str, groups[n])) + '\n')
    out.write('ALL\t' + '\t'.join(map(str, total)) + '\n')
print(prefix, 'total', dict(zip(cols, total)))
