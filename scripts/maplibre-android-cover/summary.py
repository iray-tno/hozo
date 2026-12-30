"""Usage: summary.py ROWS... Counts the rows measure.sh prints, by renderer, style and variant."""
import collections
import re
import sys

groups = collections.defaultdict(list)
for path in sys.argv[1:]:
    for line in open(path):
        parts = line.split()
        if parts[:1] != ['ROW']:
            print('NOT A ROW', line.strip())
            continue
        if 'frames=' not in line:
            print('ERROR', line.strip())
            continue
        groups[(parts[1], parts[7], parts[2])].append(dict(re.findall(r'(\w+)=(\S+)', line)))
for key, rows in sorted(groups.items()):
    count = lambda name: dict(sorted(collections.Counter(r[name] for r in rows).items()))
    print('SUMMARY', *key, f'mounts={len(rows)}', f"notloaded={sum(r['loaded'] != 'true' for r in rows)}",
          f"covered={sum(r['later'] == 'cover' for r in rows)}",
          f"frames={count('frames')}", f"uncoveredAt={count('uncoveredAt')}", f"idles={count('idles')}",
          f"later={count('later')}", *([f"seen={count('seen')}", f"surface={count('surface')}"] if 'seen' in rows[0] else []))
