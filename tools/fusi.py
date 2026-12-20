"""Genera examples/roots/atmosphere/zones.ts: per ogni fuso orario IANA un riferimento geografico approssimativo
(la città principale del fuso, da zone.tab / zone1970.tab del database tz) e gli alias storici (Asia/Calcutta,
US/Eastern, …) che alcuni browser restituiscono ancora. Nessun servizio esterno: solo i file di tzdata.
Uso: python3 tools/fusi.py [/usr/share/zoneinfo]"""
import re, sys, pathlib

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/usr/share/zoneinfo')

def coord(s):
    m = re.match(r'([+-])(\d{2})(\d{2})(\d{2})?([+-])(\d{3})(\d{2})(\d{2})?$', s)
    sa, ad, am, as_, so, od, om, os_ = m.groups()
    lat = int(ad) + int(am) / 60 + int(as_ or 0) / 3600
    lon = int(od) + int(om) / 60 + int(os_ or 0) / 3600
    return (lat if sa == '+' else -lat, lon if so == '+' else -lon)

zones = {}
for name in ('zone1970.tab', 'zone.tab'):  # zone.tab per ultimo: è più specifico (Oslo resta Oslo)
    for line in (root / name).read_text().splitlines():
        if not line or line.startswith('#'):
            continue
        f = line.split('\t')
        zones[f[2]] = coord(f[1])
links = {}
version = '?'
for line in (root / 'tzdata.zi').read_text().splitlines():
    if line.startswith('# version'):
        version = line.split()[-1]
    if line.startswith('L '):
        _, target, alias = line.split()
        if alias.startswith('Etc/') or target.startswith('Etc/'):
            continue
        links[alias] = target
for alias, target in links.items():
    while target in links:
        target = links[target]
    if target in zones and alias not in zones:
        zones[alias] = zones[target]

rows = ';'.join(f'{z}|{lat:.1f}|{lon:.1f}' for z, (lat, lon) in sorted(zones.items()))
out = pathlib.Path(__file__).resolve().parent.parent / 'examples/roots/atmosphere/zones.ts'
out.write_text(f'''/**
 * Riferimento geografico APPROSSIMATIVO per ogni fuso orario IANA: la città principale del fuso nel database tz
 * (tzdata {version}), con gli alias storici. Serve solo a stimare alba, tramonto e stagione di chi apre la pagina:
 * non è la posizione dell'utente. Generato da tools/fusi.py, non modificare a mano.
 */
const RAW =
  '{rows}';

let table: Map<string, readonly [number, number]> | null = null;

/** Latitudine e longitudine (gradi) del riferimento del fuso, o null se il fuso non ha un luogo (UTC, Etc/…). */
export function zoneReference(zone: string): readonly [number, number] | null {{
  if (!table) {{
    table = new Map();
    for (const row of RAW.split(';')) {{
      const [z, lat, lon] = row.split('|');
      table.set(z, [+lat, +lon]);
    }}
  }}
  return table.get(zone) ?? null;
}}
''')
print(len(zones), 'fusi,', len(rows), 'caratteri ->', out)
