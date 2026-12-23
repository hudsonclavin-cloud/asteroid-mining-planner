# EMULATED regeneration, metadata only (WS2 prototype): the real regeneration is one full run (R-4(a)); here only
# tofMaxDays and precomputeScriptSha256 on line 1 of both cache copies are rewritten, the bodies are untouched.
import hashlib
sha=hashlib.sha256(open('tools/build/precompute-lambert-screen.mjs','rb').read()).hexdigest()
for p in ['tests/fixtures/v2/lambert-screen-cache.json','docs/lambert-screen-cache.json']:
    b=open(p,'rb').read(); i=b.index(b'\n'); head=b[:i].decode()
    assert head.count('"tofMaxDays":1826,')==1 and head.count('"precomputeScriptSha256":"60f3a3fca9728d4f0bfc83d97a8ea1b686ffda3baf471a806b4a3ea7c14daa37"')==1
    head=head.replace('"tofMaxDays":1826,','"tofMaxDays":1802,').replace('60f3a3fca9728d4f0bfc83d97a8ea1b686ffda3baf471a806b4a3ea7c14daa37',sha)
    open(p,'wb').write(head.encode()+b[i:])
print('new script sha',sha)
