import sys, subprocess, numpy as np
f = sys.argv[1]
w, h = 135, 240
p = subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f'scale={w}:{h}:flags=area,format=gray','-f','rawvideo','-'],capture_output=True)
a = np.frombuffer(p.stdout,np.uint8).reshape(-1,h,w).astype(np.float32)
d = np.abs(np.diff(a,axis=0)).mean(axis=(1,2))
print('frames',len(a))
print('dif media %.2f  mediana %.2f' % (d.mean(), np.median(d)))
dup = np.where(d < 0.15)[0]
print('cuadros repetidos (dif<0.15):', len(dup), list(dup[:60]+1))
# saltos: dif mucho mayor que vecinos (posible cuadro saltado)
r = d[1:-1] / (0.5*(d[:-2]+d[2:])+1e-3)
sal = np.where((r > 2.2) & (d[1:-1] > 1.5))[0]+1
print('picos (posible salto/corte):', len(sal), [(int(i+1), round(float(d[i]),2)) for i in sal[:60]])
# patrón alterno: lento-rápido-lento (judder)
alt = np.where((d[1:-1] < 0.45*d[:-2]) & (d[1:-1] < 0.45*d[2:]) & (d[:-2] > 0.8))[0]+1
print('valles aislados (judder):', len(alt), list((alt[:80]+1)))

