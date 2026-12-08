"""Fits mean orbital elements for 22 moons and Pluto to JPL Horizons, and writes js/data/satellites.js.

Run from the project root:  python tools/fit_satellites.py CACHE_DIR
Needs numpy and scipy. Horizons replies are saved in CACHE_DIR and reused on later runs.

Model (evaluated identically by satState() in js/ephemeris.js):
  mean longitude  L = λ0 + n·t + ½·ṅ·t² + Σ A·sin(φ + ν·t)       (terms on 'L')
  eccentricity    k = e·cos(ϖ0 + ϖ̇·t) + Σ terms on 'k',  h = e·sin(ϖ0 + ϖ̇·t) + Σ terms on 'h'
  node            Ω = Ω0 + Ω̇·t, inclination i fixed
t is days from J2000 in TT (Horizons TDB). Angles are measured in a fixed reference plane per moon: the Laplace
plane where JPL gives one, otherwise the planet's equator on the side the moons orbit, or the ecliptic (Nereid).
Pluto is fitted the same way, heliocentric, in the J2000 ecliptic.

Each fit uses dates that the check never sees: the check dates are 300 random dates per moon from 1900 to 2100,
and every 97 days from AD 1000 to 3000 for Pluto.
"""
import json, os, sys, time, urllib.request, urllib.parse
import numpy as np
from scipy.optimize import least_squares
from scipy.signal import lombscargle

J0, JD1900, JD2100 = 2451545.0, 2415020.5, 2488069.5
AU = 149597870.7
# Starting values from JPL "Planetary Satellite Mean Elements" (https://ssd.jpl.nasa.gov/sats/elem/), copied by script:
# planet, Horizons id, frame, epoch, a (km), e, ω, M, i, node (deg), P (d), apsis period (yr), node period (yr), Laplace pole (RA, Dec)
JPL = {
 'Phobos'   : ('Mars', 401, 'Laplace', '2000-01-01.5', 9375.0, 0.015, 216.3, 189.7, 1.1, 169.2, 0.3187, '1.1', '2.3', (317.7, 52.9)),
 'Deimos'   : ('Mars', 402, 'Laplace', '2000-01-01.5', 23457.0, 0.0, 0.0, 205.0, 1.8, 54.3, 1.2625, '0.0', '56.2', (316.6, 53.5)),
 'Mimas'    : ('Saturn', 601, 'Laplace', '2000-01-01.5', 186000.0, 0.02, 160.4, 275.3, 1.6, 66.2, 0.942422, '0.493', '0.986', (40.6, 83.5)),
 'Enceladus': ('Saturn', 602, 'Laplace', '2000-01-01.5', 238400.0, 0.005, 119.5, 57.0, 0.0, 0.0, 1.370218, '2.916', '0.000', (40.6, 83.5)),
 'Tethys'   : ('Saturn', 603, 'Laplace', '2000-01-01.5', 295000.0, 0.001, 335.3, 0.0, 1.1, 273.0, 1.887802, '0.005', '4.982', (40.6, 83.5)),
 'Dione'    : ('Saturn', 604, 'Laplace', '2000-01-01.5', 377700.0, 0.002, 116.0, 212.0, 0.0, 0.0, 2.736916, '11.698', '0.000', (40.6, 83.5)),
 'Rhea'     : ('Saturn', 605, 'Laplace', '2000-01-01.5', 527200.0, 0.001, 44.3, 31.5, 0.3, 133.7, 4.517503, '33.939', '35.775', (40.6, 83.5)),
 'Titan'    : ('Saturn', 606, 'Laplace', '2000-01-01.5', 1221900.0, 0.029, 78.3, 11.7, 0.3, 78.6, 15.945448, '346.680', '687.370', (36.4, 84.0)),
 'Iapetus'  : ('Saturn', 608, 'Laplace', '2000-01-01.5', 3561700.0, 0.028, 254.5, 74.8, 7.6, 86.5, 79.331002, '1662.900', '3130.302', (288.7, 78.9)),
 'Miranda'  : ('Uranus', 705, 'equatorial', '2000-01-01.5', 129846.0, 0.001, 154.8, 73.0, 4.4, 100.9, 1.413479, '8.939', '17.787', None),
 'Ariel'    : ('Uranus', 701, 'equatorial', '2000-01-01.5', 190929.0, 0.001, 9.6, 193.5, 0.0, 0.0, 2.520379, '28.901', '0.000', None),
 'Umbriel'  : ('Uranus', 702, 'equatorial', '2000-01-01.5', 265986.0, 0.004, 183.4, 253.0, 0.1, 174.8, 4.144177, '64.126', '129.945', None),
 'Titania'  : ('Uranus', 703, 'equatorial', '2000-01-01.5', 436298.0, 0.002, 184.0, 68.1, 0.1, 29.5, 8.705869, '579.928', '1644.649', None),
 'Oberon'   : ('Uranus', 704, 'equatorial', '2000-01-01.5', 583511.0, 0.002, 132.2, 143.6, 0.1, 76.8, 13.463237, '158.604', '192.798', None),
 'Proteus'  : ('Neptune', 808, 'equatorial', '2000-01-01.5', 117700.0, 0.001, 357.2, 297.4, 0.6, 355.5, 1.1229, '6.5', '13.1', None),
 'Triton'   : ('Neptune', 801, 'equatorial', '2000-01-01.5', 354800.0, 0.0, 0.0, 63.0, 157.3, 177.7, 5.8792, '675.2', '299.4', None),
 'Nereid'   : ('Neptune', 802, 'ecliptic', '2020-01-01.0', 5513900.0, 0.751, 296.8, 318.5, 5.1, 319.5, 360.133039, '7990.433', '9426.334', None),
 'Charon'   : ('Pluto', 901, 'equatorial', '2000-01-01.5', 19600.0, 0.0, 0.0, 304.1, 0.0, 0.0, 6.387222, '-', '-', None),
 'Io'       : ('Jupiter', 501, 'Laplace', '2000-01-01.5', 421800.0, 0.004, 49.1, 330.9, 0.0, 0.0, 1.762732, '1.333', '0.000', (268.1, 64.5)),
 'Europa'   : ('Jupiter', 502, 'Laplace', '2000-01-01.5', 671100.0, 0.009, 45.0, 345.4, 0.5, 184.0, 3.525463, '1.394', '30.202', (268.1, 64.5)),
 'Ganymede' : ('Jupiter', 503, 'Laplace', '2000-01-01.5', 1070400.0, 0.001, 198.3, 324.8, 0.2, 58.5, 7.155588, '68.301', '137.812', (268.2, 64.6)),
 'Callisto' : ('Jupiter', 504, 'Laplace', '2000-01-01.5', 1882700.0, 0.007, 43.8, 87.4, 0.3, 309.1, 16.69044, '277.921', '577.264', (268.7, 64.8)),
}
# Uranus's IAU north pole is on the side its moons orbit clockwise from, so fitting against it puts i near 180°, where
# the fit loses the inclination. The opposite pole is used instead. Neptune and Pluto: IAU poles. Nereid: ecliptic pole.
EQ_POLE = {'Uranus': (257.311 - 180, 15.175), 'Neptune': (299.36, 43.46), 'Pluto': (132.993, -6.163)}
ECL_POLE = (270.0, 66.560708)
CENTRE = {'Mars': '500@499', 'Jupiter': '500@599', 'Saturn': '500@699', 'Uranus': '500@799', 'Neptune': '500@899', 'Pluto': '500@999'}
# Periodic longitude terms needed where a moon is in or near resonance (fitted to longitudes tracked every 2 years):
# Mimas–Tethys 4:2 resonance (70.7-year libration), Miranda (12.6-year term from Ariel and Umbriel).
LONGITUDE_TERMS = {'Mimas': 2, 'Tethys': 1, 'Miranda': 2}
NEPTUNE_YEAR = 164.79 * 365.25     # Nereid's solar perturbations repeat twice per Neptune year
PLUTO_START = (39.482, 0.2488, 17.16, 110.30, 224.07, 238.93, 90560)   # a, e, i, Ω, ϖ, L (J2000), P (d)
PLUTO_TERMS = 2

def fetch(cache, name, command, centre, tlist=None, span=None, plane='FRAME'):
    path = os.path.join(cache, name + '.txt')
    if not os.path.exists(path):
        os.makedirs(cache, exist_ok=True)
        chunks = []
        for g in ([tlist[i:i + 60] for i in range(0, len(tlist), 60)] if tlist is not None else [None]):
            q = dict(format='text', COMMAND=f"'{command}'", CENTER=f"'{centre}'", EPHEM_TYPE="'VECTORS'", REF_PLANE=f"'{plane}'",
                     REF_SYSTEM="'ICRF'", OUT_UNITS="'KM-S'", VEC_TABLE="'1'", CSV_FORMAT="'YES'", OBJ_DATA="'NO'")
            if g is not None: q.update(TLIST=' '.join(f"'{t:.6f}'" for t in g), TLIST_TYPE="'JD'")
            else: q.update(START_TIME=f"'{span[0]}'", STOP_TIME=f"'{span[1]}'", STEP_SIZE=f"'{span[2]}'")
            for attempt in range(4):
                try:
                    txt = urllib.request.urlopen('https://ssd.jpl.nasa.gov/api/horizons.api?' + urllib.parse.urlencode(q), timeout=120).read().decode(); break
                except OSError:
                    if attempt == 3: raise
                    time.sleep(3)
            if '$$SOE' not in txt: raise RuntimeError(f'{name}: Horizons error\n{txt[-500:]}')
            chunks.append(txt.split('$$SOE')[1].split('$$EOE')[0].strip())
        src = txt[txt.find('{source:') + 8:].split('}')[0].strip() if '{source:' in txt else ''
        with open(path, 'w') as f: f.write('# source ' + src + '\n' + '\n'.join(chunks) + '\n')
    rows, src = [], ''
    for line in open(path).read().splitlines():
        if line.startswith('# source'): src = line.split()[-1]; continue
        f = line.split(',')
        if len(f) > 4: rows.append([float(f[0]), float(f[2]), float(f[3]), float(f[4])])
    return np.array(rows), src

def axes(ra, dec):
    a, d = np.radians(ra), np.radians(dec)
    P = np.array([np.cos(d)*np.cos(a), np.cos(d)*np.sin(a), np.sin(d)]); N = np.array([-np.sin(a), np.cos(a), 0.])
    return N, np.cross(P, N), P
ECLIPTIC_AXES = (np.array([1., 0, 0]), np.array([0, 1., 0]), np.array([0, 0, 1.]))

# Parameter vector: λ0, n, ṅ, k0 = e·cos ϖ0, h0 = e·sin ϖ0, ϖ̇, p = sin(i/2)·sin Ω0, q = sin(i/2)·cos Ω0, Ω̇, a-scale
LO = np.full(10, -np.inf); HI = np.full(10, np.inf)
LO[[3, 4]], HI[[3, 4]] = -0.9, 0.9; LO[[6, 7]], HI[[6, 7]] = -1, 1; LO[9], HI[9] = 0.8, 1.2
def elements(x):
    lam0, n, ndot, k, h, dw, p, q, dO, asc = x[:10]
    return dict(lam0=lam0, n=n, ndot=ndot, e=np.hypot(k, h), w0=np.degrees(np.arctan2(h, k)), dw=dw,
                i=2*np.degrees(np.arcsin(min(1.0, np.hypot(p, q)))), O0=np.degrees(np.arctan2(p, q)), dO=dO, asc=asc)

def position(x, terms, t, ax):
    """Position in units of the fitted semi-major axis. terms: (target 'L'|'k'|'h', A, φ0 deg, ν deg/day)."""
    el = elements(x)
    L = el['lam0'] + el['n']*t + 0.5*el['ndot']*t*t
    w = np.radians(el['w0'] + el['dw']*t); k = el['e']*np.cos(w); h = el['e']*np.sin(w)
    for tg, A, ph, nu in terms:
        s = A*np.sin(np.radians(ph + nu*t))
        if tg == 'L': L = L + s
        elif tg == 'k': k = k + s
        else: h = h + s
    e = np.hypot(k, h); w = np.arctan2(h, k); O = np.radians(el['O0'] + el['dO']*t); I = np.radians(el['i'])
    M = np.mod(np.radians(L) - w, 2*np.pi); E = M + e*np.sin(M)
    for _ in range(30): E = E - (E - e*np.sin(E) - M)/(1 - e*np.cos(E))
    nu_ = 2*np.arctan2(np.sqrt(1 + e)*np.sin(E/2), np.sqrt(1 - e)*np.cos(E/2)); r = 1 - e*np.cos(E); u = nu_ + w - O
    xf = r*(np.cos(O)*np.cos(u) - np.sin(O)*np.sin(u)*np.cos(I)); yf = r*(np.sin(O)*np.cos(u) + np.cos(O)*np.sin(u)*np.cos(I)); zf = r*np.sin(u)*np.sin(I)
    N, Q, P = ax
    return np.outer(xf, N) + np.outer(yf, Q) + np.outer(zf, P)

def unpack_terms(p, spec):
    return [(tg, float(np.hypot(p[2*j], p[2*j + 1])), float(np.degrees(np.arctan2(p[2*j], p[2*j + 1]))), nu) for j, (tg, nu) in enumerate(spec)]

def fit(x0, spec, t, v, ax, a_ref, free=None, terms0=None):
    """Least squares on unit-vector direction plus r/a. spec: periodic terms (target, ν) whose amplitude and phase are fitted."""
    free = np.ones(10, bool) if free is None else free
    pt0 = np.full(2*len(spec), 1e-4) if terms0 is None else np.array(terms0, float)
    def split(p):
        x = x0.copy(); x[free] = p[:free.sum()]; return x, unpack_terms(p[free.sum():], spec)
    def res(p):
        x, terms = split(p); m = position(x, terms, t, ax); rm = np.linalg.norm(m, axis=1); ro = np.linalg.norm(v, axis=1)
        return np.concatenate([(m/rm[:, None] - v/ro[:, None]).ravel(), 0.5*(rm - ro/(a_ref*x[9]))])
    lo = np.concatenate([LO[free], np.full(len(pt0), -np.inf)]); hi = np.concatenate([HI[free], np.full(len(pt0), np.inf)])
    p0 = np.clip(np.concatenate([x0[free], pt0]), lo + 1e-9, hi - 1e-9)
    p = least_squares(res, p0, bounds=(lo, hi), x_scale='jac', max_nfev=8000).x
    return split(p) + (p[free.sum():],)

def separation(x, terms, D, ax):
    m = position(x, terms, D[:, 0] - J0, ax); v = D[:, 1:]
    c = (m/np.linalg.norm(m, axis=1)[:, None]*v/np.linalg.norm(v, axis=1)[:, None]).sum(1)
    return np.degrees(np.arccos(np.clip(c, -1, 1)))

def start_vector(d):
    planet, code, frame, epoch, a, e, w, M, i, node, P, Pa, Pn, pole = d
    if frame == 'equatorial' and planet == 'Uranus': node = (180 - node) % 360   # same plane, seen from the opposite pole
    Pa = float(Pa) if Pa not in ('-',) else 0.0; Pn = float(Pn) if Pn not in ('-',) else 0.0
    dw = 360/(Pa*365.25) if Pa >= 0.1 else 0.0       # below 0.1 yr the apsis of a near-circular orbit is not meaningful
    dO = -360/(Pn*365.25) if Pn > 0 else 0.0
    n = 360/P + dw; lam = node + w + M
    if epoch != '2000-01-01.5': lam -= n*(2458849.5 - J0)   # Nereid's elements are for 2020-01-01.0 TDB
    wb = node + w; e = max(e, 1e-4); i = max(i, 0.05)
    return np.array([lam % 360, n, 0.0, e*np.cos(np.radians(wb)), e*np.sin(np.radians(wb)), dw,
                     np.sin(np.radians(i)/2)*np.sin(np.radians(node)), np.sin(np.radians(i)/2)*np.cos(np.radians(node)), dO, 1.0])

def fit_times(P):
    t = list(J0 + np.linspace(0, 3*P, 60, endpoint=False))
    for dt in [10, 30, 100, 300, 1000, 3000, 10000, 20000, 36000]:
        for s in (-1, 1): t += list(J0 + s*dt + np.linspace(0, P, 6, endpoint=False))
    return sorted(x for x in t if JD1900 <= x <= JD2100)

def staged(x, D, ax, a_ref, P, limits):
    t = D[:, 0] - J0; v = D[:, 1:]
    first = np.zeros(10, bool); first[[0, 1, 3, 4, 6, 7, 9]] = True
    for lim, free in [(3*P + 1, first)] + [(L, np.array([True]*10) & (np.arange(10) != 2) | ((np.arange(10) == 2) & (L > 5000))) for L in limits]:
        sel = np.abs(t) <= lim
        if sel.sum() >= 12: x, _, _ = fit(x, [], t[sel], v[sel], ax, a_ref, free=free)
    return x

def longitude_terms(x, Dblocks, ax, K):
    """Tracks the mean-longitude offset of each 6-point block from model x, outward from 2000, then finds K periodic terms."""
    t = Dblocks[:, 0] - J0; v = Dblocks[:, 1:]; nb = len(t)//6; tb = t[:nb*6].reshape(nb, 6); vb = v[:nb*6].reshape(nb, 6, 3)
    def r_off(dl, tt, vv):
        y = x.copy(); y[0] += dl[0]; m = position(y, [], tt, ax)
        return (m/np.linalg.norm(m, axis=1)[:, None] - vv/np.linalg.norm(vv, axis=1)[:, None]).ravel()
    tc = tb.mean(1); off = np.full(nb, np.nan); c = int(np.argmin(np.abs(tc)))
    for i in [c] + [j for k in range(1, nb) for j in (c + k, c - k) if 0 <= j < nb]:
        done = ~np.isnan(off)
        if done.sum() >= 3:
            near = np.argsort(np.abs(tc[done] - tc[i]))[:4]; guess = np.polyval(np.polyfit(tc[done][near], off[done][near], 2), tc[i])
        else: guess = off[done][0] if done.any() else 0.0
        off[i] = min((least_squares(r_off, [g], args=(tb[i], vb[i])) for g in guess + np.array([-20, -10, 0, 10, 20])), key=lambda s: s.cost).x[0]
    ty = tc/365.25; p = np.polyfit(ty, off, 2)
    for _ in range(K):
        res = off - series(p, ty); periods = np.linspace(4.5, 250, 6000)
        Pbest = periods[np.argmax(lombscargle(ty, res - res.mean(), 2*np.pi/periods, normalize=True))]
        p = min((least_squares(lambda q: series(q, ty) - off, np.concatenate([p, [res.std()*1.4, ph, Pbest]])) for ph in np.linspace(0, 2*np.pi, 8, endpoint=False)), key=lambda s: s.cost).x
    y = x.copy(); y[0] += p[2]; y[1] += p[1]/365.25; y[2] += 2*p[0]/365.25**2
    return y, [('L', p[3 + 3*j], np.degrees(p[4 + 3*j]), 360/(p[5 + 3*j]*365.25)) for j in range(K)]
def series(p, ty):
    return np.polyval(p[:3], ty) + sum(p[3 + 3*j]*np.sin(p[4 + 3*j] + 2*np.pi*ty/p[5 + 3*j]) for j in range((len(p) - 3)//3))

def main(cache):
    out, report = {}, []
    for name, d in JPL.items():
        planet, code, frame, P, pole = d[0], d[1], d[2], d[10], d[13]
        ax = axes(*(pole if frame == 'Laplace' else ECL_POLE if frame == 'ecliptic' else EQ_POLE[planet]))
        fitD, src = fetch(cache, f'{name}_fit', code, CENTRE[planet], fit_times(P))
        valD, _ = fetch(cache, f'{name}_val', code, CENTRE[planet], sorted(np.random.default_rng(code).uniform(JD1900, JD2100, 300)))
        x = start_vector(d); terms = []
        if name in LONGITUDE_TERMS:
            x = staged(x, fitD, ax, d[4], P, (12, 40, 120, 400, 1300))
            blocks = [t0 + s for t0 in np.arange(JD1900, JD2100 - P, 730.5) for s in np.linspace(0, P, 6, endpoint=False)]
            blkD, _ = fetch(cache, f'{name}_blocks', code, CENTRE[planet], blocks)
            x, terms = longitude_terms(x, blkD, ax, LONGITUDE_TERMS[name])
            allD = np.vstack([fitD, blkD]); spec = [(tg, nu) for tg, A, ph, nu in terms]
            p0 = sum([[A*np.sin(np.radians(ph)), A*np.cos(np.radians(ph))] for tg, A, ph, nu in terms], [])
            x, terms, _ = fit(x, spec, allD[:, 0] - J0, allD[:, 1:], ax, d[4], terms0=p0)
        elif name == 'Nereid':
            x = staged(x, fitD, ax, d[4], P, (12, 40, 120, 400, 1300, 4000, 12000, 25000, 40000))
            dense, _ = fetch(cache, 'Nereid_dense', code, CENTRE[planet], span=('1900-01-02', '2099-12-30', '5 d'))
            x, _, _ = fit(x, [], dense[:, 0] - J0, dense[:, 1:], ax, d[4])
            nu = 2*360/NEPTUNE_YEAR
            x, terms, _ = fit(x, [('L', nu), ('k', nu), ('h', nu)], dense[:, 0] - J0, dense[:, 1:], ax, d[4])
        else:
            x = staged(x, fitD, ax, d[4], P, (12, 40, 120, 400, 1300, 4000, 12000, 25000, 40000))
        s = separation(x, terms, valD, ax)
        out[name] = dict(ax=ax, x=x, terms=terms)
        report.append(f'{name:9s} worst {s.max():6.3f}°  rms {np.sqrt((s**2).mean()):6.3f}°  ({len(valD)} check dates 1900–2100, {src})')
    # Pluto, heliocentric J2000 ecliptic
    PF, src = fetch(cache, 'Pluto_fit', '9', '500@10', span=('1000-01-01', '3000-01-01', '20 d'), plane='ECLIPTIC')
    PV, _ = fetch(cache, 'Pluto_val', '9', '500@10', span=('1000-02-03', '2999-12-01', '97 d'), plane='ECLIPTIC')
    a0, e0, i0, O0, wb0, L0, Pd = PLUTO_START
    x = np.array([L0, 360/Pd, 0, e0*np.cos(np.radians(wb0)), e0*np.sin(np.radians(wb0)), 0,
                  np.sin(np.radians(i0)/2)*np.sin(np.radians(O0)), np.sin(np.radians(i0)/2)*np.cos(np.radians(O0)), 0, 1.0])
    t, v = PF[:, 0] - J0, PF[:, 1:]/AU
    for lim in [50, 150, 400, 700, 1001]:
        sel = np.abs(t) <= lim*365.25; x, _, _ = fit(x, [], t[sel], v[sel], ECLIPTIC_AXES, a0)
    lon = lambda m: np.degrees(np.arctan2(m[:, 1], m[:, 0]))
    res = (lon(position(x, [], t, ECLIPTIC_AXES)) - lon(v) + 540) % 360 - 180; periods = np.linspace(20, 1500, 6000)
    power = lombscargle(t/365.25, -res + res.mean(), 2*np.pi/periods, normalize=True); picks = []
    for p in periods[np.argsort(power)[::-1]]:
        if all(abs(p - c)/c > 0.1 for c in picks): picks.append(p)
        if len(picks) == PLUTO_TERMS: break
    x, terms, _ = fit(x, [('L', 360/(p*365.25)) for p in picks], t, v, ECLIPTIC_AXES, a0, terms0=[1e-3]*(2*PLUTO_TERMS))
    m = position(x, terms, PV[:, 0] - J0, ECLIPTIC_AXES); vv = PV[:, 1:]
    dl = (lon(m) - lon(vv) + 540) % 360 - 180
    db = np.degrees(np.arcsin(m[:, 2]/np.linalg.norm(m, axis=1)) - np.arcsin(vv[:, 2]/np.linalg.norm(vv, axis=1)))
    out['Pluto'] = dict(x=x, terms=terms, a=a0*x[9])
    report.append(f'Pluto     worst {np.abs(dl).max():6.3f}° longitude, {np.abs(db).max():6.3f}° latitude  ({len(PV)} check dates 1000–3000, {src})')
    write_js(out, report)
    print('\n'.join(report))

def write_js(out, report):
    def el_list(x):
        e = elements(x); return [e[k] for k in ('lam0', 'n', 'ndot', 'e', 'w0', 'dw', 'i', 'O0', 'dO')]
    def num(v): return f'{v:.10g}'
    def terms_js(terms): return '[' + ', '.join(f"['{tg}', {num(A)}, {num(ph % 360)}, {num(nu)}]" for tg, A, ph, nu in terms) + ']'
    lines = ['// Generated by tools/fit_satellites.py from JPL Horizons. Do not edit; rerun the tool instead.',
             '// Mean elements fitted to Horizons; worst direction error on dates not used in the fit:']
    lines += ['//   ' + r for r in report]
    lines += ['// el: λ0, n, ṅ, e, ϖ0, ϖ̇, i, Ω0, Ω̇  (degrees, days from J2000 TT); terms: [L|k|h, amplitude, phase°, rate °/day]',
              '// pole: RA, Dec (ICRF) of the reference plane; longitudes start at its ascending node on the ICRF equator',
              'const SAT_ELEM = {']
    for name, f in out.items():
        if name == 'Pluto': continue
        N, Q, P = f['ax']; ra = np.degrees(np.arctan2(P[1], P[0])) % 360; dec = np.degrees(np.arcsin(P[2]))
        lines.append(f"  {name}: {{pole: [{num(ra)}, {num(dec)}], el: [{', '.join(num(v) for v in el_list(f['x']))}], terms: {terms_js(f['terms'])}}},")
    lines.append('};')
    p = out['Pluto']
    lines.append('// Pluto: heliocentric, J2000 ecliptic; a in AU')
    lines.append(f"const PLUTO_ELEM = {{a: {num(p['a'])}, el: [{', '.join(num(v) for v in el_list(p['x']))}], terms: {terms_js(p['terms'])}}};")
    with open('js/data/satellites.js', 'w', encoding='utf-8', newline='\n') as f: f.write('\n'.join(lines) + '\n')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'horizons_cache')
