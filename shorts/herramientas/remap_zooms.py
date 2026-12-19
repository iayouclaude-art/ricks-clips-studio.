# remap_zooms.py <palabras viejas> <retoques viejos> <carpeta vídeo>: pone cada zoom en la misma palabra de la voz nueva
# (correr DESPUÉS de planificar con la voz nueva: recorta los zooms a los límites de las tomas de proyecto.json)
import json, sys
old = json.load(open(sys.argv[1])); r = json.load(open(sys.argv[2])); d = sys.argv[3]
new = json.load(open(d + '/palabras.json'))
assert [w['w'] for w in old] == [w['w'] for w in new]
T = {t['id']: t for t in json.load(open(d + '/proyecto.json'))['tomas']}
def remap(f):
    k = max([i for i, w in enumerate(old) if w['a'] <= f] or [0])
    if k + 1 < len(old) and abs(old[k + 1]['a'] - f) < abs(f - old[k]['a']): k += 1
    return new[k]['a'] + f - old[k]['a']
for tid, v in r.items():
    t = T[tid]
    for z in v.get('zooms', []):
        z['f'] = max(t['a'] + 2, min(t['b'] - 6, remap(z['f'])))
        if 'hasta' in z: z['hasta'] = max(z['f'] + 8, min(t['b'] - 2, remap(z['hasta'])))
json.dump(r, open(d + '/retoques.json', 'w'), ensure_ascii=False, indent=1)
print({k: [z['f'] for z in v.get('zooms', [])] for k, v in r.items()})
