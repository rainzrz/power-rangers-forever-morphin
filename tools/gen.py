"""Gemini image generator helper.
Usage: python tools/gen.py <out.png> "<prompt>" [ref1.png ref2.png ...] [--model NAME] [--aspect 16:9]
Reads GEMINI_API_KEY from .env at project root.
"""
import base64, json, os, sys, urllib.request, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_key():
    with open(os.path.join(ROOT, '.env'), encoding='utf-8') as f:
        for line in f:
            if line.startswith('GEMINI_API_KEY='):
                return line.strip().split('=', 1)[1]
    raise SystemExit('GEMINI_API_KEY missing in .env')


def generate(out, prompt, refs=(), model='gemini-3-pro-image', aspect=None, retries=3):
    key = load_key()
    parts = [{'text': prompt}]
    for r in refs:
        with open(r, 'rb') as f:
            parts.append({'inline_data': {'mime_type': 'image/png', 'data': base64.b64encode(f.read()).decode()}})
    body = {'contents': [{'parts': parts}],
            'generationConfig': {'responseModalities': ['TEXT', 'IMAGE']}}
    if aspect:
        body['generationConfig']['imageConfig'] = {'aspectRatio': aspect}
    url = 'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s' % (model, key)
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=300) as resp:
                data = json.loads(resp.read().decode())
            for cand in data.get('candidates', []):
                for p in cand.get('content', {}).get('parts', []):
                    inl = p.get('inlineData') or p.get('inline_data')
                    if inl:
                        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
                        with open(out, 'wb') as f:
                            f.write(base64.b64decode(inl['data']))
                        print('OK', out)
                        return out
            last = json.dumps(data)[:600]
        except Exception as e:  # noqa
            last = str(e)
            if hasattr(e, 'read'):
                last += e.read().decode()[:600]
        print('retry', attempt, last)
        time.sleep(3)
    raise SystemExit('FAILED %s: %s' % (out, last))


if __name__ == '__main__':
    args = sys.argv[1:]
    model = 'gemini-3-pro-image'
    aspect = None
    if '--model' in args:
        i = args.index('--model'); model = args[i + 1]; del args[i:i + 2]
    if '--aspect' in args:
        i = args.index('--aspect'); aspect = args[i + 1]; del args[i:i + 2]
    generate(args[0], args[1], args[2:], model=model, aspect=aspect)
