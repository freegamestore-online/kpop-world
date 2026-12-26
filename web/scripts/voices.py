"""Sings the producers' songs. Run by voices.mjs while the game is being built, never on a player's device.

The voice is Kokoro (Apache 2.0), a model that normally reads text aloud. It is opened up here so that the length,
pitch and loudness of every sound are given from outside, which makes it sing. No recording of any singer is used.

  python voices.py <model folder> <jobs.json> <output folder> <worker> <workers> <stop at, unix time>
"""
import json, os, re, sys, time
import numpy as np
import onnx, onnxruntime as ort, soundfile as sf
from onnx import TensorProto as T, helper as H
from scipy.signal import resample_poly

HOME, JOBS, OUT, ME, ALL, UNTIL = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), float(sys.argv[6])
RATE, FR, PAD, TAIL = 24000, 600 / 24000, 0.5, 0.7

# Korean and Japanese words, spelled in the sounds the model knows
OWN = {'하나': 'hɑnɑ', '둘': 'dul', '셋': 'sɛt', '가자': 'kɑʤɑ', '다시': 'tɑʃi', '우리': 'uɾi', '괜찮아': 'kwɛnʧɑnɑ',
       'sora': 'soɾɑ', 'ikou': 'ikoː', 'daijoubu': 'dɑiʤoːbu', 'minna': 'minnɑ', 'yume': 'jumɛ'}
VOWEL = set('AIOQWYaeiouɑɐɒæəɚɛɜɪʊʌɔᵊᵻ')
SILENT = set('ptkfsʃʧθh ; :,.!?')
SHORTEST = {**{c: 3 for c in 'ptkbdɡʧʤhszʃʒfvθð'}, **{c: 2 for c in 'mnŋlɹwj'}}

tokens, lexicon = {}, {}
for l in open(HOME + '/tokens.txt', encoding='utf8'):
    c, i = l.rstrip('\n').rsplit(' ', 1)
    tokens[c or ' '] = int(i)
tokens[' '] = 16
for l in open(HOME + '/lexicon-us-en.txt', encoding='utf8'):
    p = l.split()
    lexicon.setdefault(p[0], p[1:])
styles = np.fromfile(HOME + '/voices.bin', dtype=np.float32).reshape(-1, 510, 1, 256)

def only(m, names):
    """A copy of the model that holds just what these results need. Reading a line this way takes a twentieth of the time."""
    def uses(n):
        yield from n.input
        for a in n.attribute:
            for g in ([a.g] if a.HasField('g') else []) + list(a.graphs):
                yield from (o.name for o in g.output)
                for q in g.node:
                    yield from uses(q)
    c, need, nodes = onnx.ModelProto.FromString(m.SerializeToString()), set(names), []
    g = c.graph
    for n in reversed(g.node):
        if need.intersection(n.output):
            nodes.append(n.SerializeToString())
            need.update(uses(n))
    kept = [t.SerializeToString() for t in g.initializer if t.name in need]
    ends = [o.SerializeToString() for o in g.output if o.name in names]
    del g.node[:], g.initializer[:], g.output[:]
    g.node.extend(onnx.NodeProto.FromString(n) for n in reversed(nodes))
    g.initializer.extend(onnx.TensorProto.FromString(t) for t in kept)
    g.output.extend(onnx.ValueInfoProto.FromString(o) for o in ends)
    return c

def open_up():
    """Two copies of the model: one that tells how it would read a line, one that takes its lengths, pitch and loudness from us."""
    m = onnx.load(HOME + '/model.onnx')
    names = ('/Clip_output_0', '/If_output_0', '/If_1_output_0')
    for o in names:
        m.graph.output.append(H.make_tensor_value_info(o, T.FLOAT, None))
    onnx.save(only(m, names), HOME + '/read.onnx')
    del m.graph.output[-3:]
    for old, new in zip(names, ('dur', 'f0', 'amp')):
        for n in m.graph.node:
            for k, i in enumerate(n.input):
                if i == old:
                    n.input[k] = new
    m.graph.input.extend([H.make_tensor_value_info('dur', T.FLOAT, None), H.make_tensor_value_info('f0', T.FLOAT, [1, None]), H.make_tensor_value_info('amp', T.FLOAT, [1, None])])
    onnx.save(m, HOME + '/sing.onnx')

if ALL == 0:
    open_up()
    sys.exit()

opt = ort.SessionOptions()
opt.log_severity_level = 3
opt.intra_op_num_threads = 1
read, sing = ort.InferenceSession(HOME + '/read.onnx', opt), ort.InferenceSession(HOME + '/sing.onnx', opt)

def feed(ids, style):
    return {'tokens': np.array([[0, *ids, 0]], np.int64), 'style': style[len(ids)].astype(np.float32), 'speed': np.array([1], np.float32)}

def split(ph):
    """The sounds of a word as syllables: a consonant goes with the vowel after it, except one that closes."""
    ph = [p for p in ph if p not in 'ˈˌ']
    v = [i for i, p in enumerate(ph) if p in VOWEL]
    out, s = [], 0
    for a, b in zip(v, v[1:]):
        cut = b - 1 if b - a > 1 else b
        out.append(ph[s:cut])
        s = cut
    return out + [ph[s:]]

def line(words, notes, beat, style):
    """notes: [midi or None, beats], one for each syllable. Gives the sound and how long it runs before the first beat."""
    ids, kind, syl, k = [], [], [], 0
    for w in words:
        for sy in split(list(OWN[w]) if w in OWN else lexicon[w.lower()]):
            for p in sy:
                ids.append(tokens[p]); kind.append(p); syl.append(k)
            k += 1
        ids.append(16); kind.append(' '); syl.append(k - 1)
    ids[-1] = tokens['.']
    n, sung, on, end, t = len(ids), [], [], [], 0
    for m, b in notes:
        if m is not None:
            sung.append(m); on.append(t); end.append(t + b * beat)
        t += b * beat
    if len(sung) != k:
        raise ValueError(f'{words}: {k} syllables, {len(sung)} notes')
    d, _, a = read.run(['/Clip_output_0', '/If_output_0', '/If_1_output_0'], feed(ids, style))
    d, a = d.reshape(-1), a.reshape(-1)
    # The vowels start on the beat, and the consonants before them borrow from the note before
    lead = 8 * FR
    vi = [next(j for j in range(n) if syl[j] == i and kind[j] in VOWEL) for i in range(k)]
    cons = np.zeros(n)
    for j in range(n):
        if kind[j] == ' ':
            cons[j] = 1
        elif j not in vi:
            cons[j] = min(max(d[j + 1], SHORTEST.get(kind[j], 2)), 5)
    dur = np.zeros(n + 2)
    x = lambda s: int(round((s + lead) / FR))
    for i in range(k):
        v, nxt = vi[i], vi[i + 1] if i + 1 < k else n
        room = (x(on[i + 1]) if i + 1 < k else x(end[-1])) - x(on[i])
        hold = min(room, x(end[i]) - x(on[i]))
        mid = list(range(v + 1, nxt))
        c = sum(cons[j] for j in mid)
        if c > room * .7:
            for j in mid:
                cons[j] = max(1, np.floor(cons[j] * room * .7 / c))
            c = sum(cons[j] for j in mid)
        gap = room - hold
        dur[v + 1] = max(2, room - c if gap < 3 else hold - 1)
        for j in mid:
            dur[j + 1] = cons[j]
        if gap >= 3:
            rest = [j for j in mid if kind[j] == ' ']
            dur[(rest[0] if rest else v) + 1] += max(0, room - dur[v + 1] - c)
    for j in range(vi[0]):
        dur[j + 1] = cons[j]
    dur[0] = max(1, 8 - sum(cons[:vi[0]]))
    dur[n] = max(dur[n], 2)
    dur[n + 1] = 8
    dur = np.round(dur).astype(np.float32)
    size = int(dur.sum()) * 2
    pos = np.concatenate([[0], np.cumsum(dur)]).astype(int) * 2
    was = np.concatenate([[0], np.cumsum(d)]).astype(int) * 2
    amp, voiced, note = np.zeros(size, np.float32), np.zeros(size, bool), np.zeros(size)
    for j in range(n + 2):
        o0, o1, q0, q1 = was[j], was[j + 1], pos[j], pos[j + 1]
        if q1 > q0 and o1 > o0:
            hard = 0 < j <= n and kind[j - 1] not in VOWEL and kind[j - 1] != ' '
            amp[q0:q1] = np.interp(np.linspace(0, 1, q1 - q0), np.linspace(0, 1, o1 - o0), a[o0:o1]) * (1.4 if hard else 1)
    starts = [pos[v + 1] for v in vi] + [size]
    for i in range(k):
        note[starts[i]:starts[i + 1]] = sung[i]
    note[:starts[0]] = sung[0]
    for j in range(n):
        if kind[j] not in SILENT:
            voiced[pos[j + 1]:pos[j + 2]] = True
    voiced[pos[n]:] = False
    # Glide between notes, a little scoop into each, and vibrato once a note is held
    ker = np.hanning(11); ker /= ker.sum()
    g = np.convolve(np.pad(note, 5, mode='edge'), ker, 'valid')
    for i in range(k):
        q0, long = starts[i], starts[i + 1] - starts[i]
        g[q0:q0 + min(7, long)] -= np.linspace(.35, 0, 7)[:min(7, long)]
        if long > 28:
            tt = np.arange(long - 20)
            g[q0 + 20:starts[i + 1]] += .25 * np.minimum(1, tt / 20) * np.sin(2 * np.pi * 5.6 * tt * .0125)
    f0 = 440 * 2 ** ((g - 69) / 12) * voiced
    y = sing.run(['audio'], {**feed(ids, style), 'dur': dur[None], 'f0': f0[None].astype(np.float32), 'amp': amp[None]})[0]
    return np.asarray(y, np.float64).reshape(-1), lead

def song(job):
    style = sum(w * styles[v] for v, w in job['mix'])
    up, beat = job['young'] / 100, 60 / job['bpm']
    slot = int(round((8 * beat + PAD + TAIL) * RATE))
    whole = np.zeros(slot * len(job['lines']))
    for i, (words, notes) in enumerate(job['lines']):
        tune = [(None if p[0] == 'r' else int(p[0]) + job['key'] - 12 * np.log2(up), int(p[1]) / 4) for p in (q.split('/') for q in notes.split())]
        y, lead = line(words.split(), tune, beat * up, style)
        # Sung lower and slower, then played a little faster: that is what makes the voice sound young
        y, lead = resample_poly(y, 100, job['young']), lead / up
        loud = np.sqrt(np.mean(np.sort(y ** 2)[len(y) // 2:]))
        y *= .16 / max(loud, 1e-4)
        y = np.tanh(y * 1.1) / 1.1
        at = i * slot + int(round((PAD - lead) * RATE))
        y = y[:(i + 1) * slot - at]
        edge = 120
        y[:edge] *= np.linspace(0, 1, edge)
        y[-edge * 6:] *= np.linspace(1, 0, edge * 6)
        whole[at:at + len(y)] += y
    return whole

for i, job in enumerate(json.load(open(JOBS, encoding='utf8'))):
    if i % ALL != ME or time.time() > UNTIL:
        continue
    try:
        y = song(job)
        path = f"{OUT}/{job['name']}"
        sf.write(path + '.part', y, RATE, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=.62)
        back, _ = sf.read(path + '.part')
        os.replace(path + '.part', path)
        # Where the sound first gets loud, so the game can line it up whatever the phone's decoder adds in front
        print(json.dumps([job['name'], round(float(np.argmax(np.abs(back) > .05)) / RATE, 4)]), flush=True)
    except Exception as e:
        print(f"{job['name']}: {e}", file=sys.stderr, flush=True)
