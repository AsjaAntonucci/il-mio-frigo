"""prova.py <porta> <cartella>: prova completa su un emulatore (scansione, data, salvataggio, pop-up, notifica)."""
import subprocess, sys, re, time, os
port, out = sys.argv[1], sys.argv[2]
ADB = [os.path.join(os.environ.get('ANDROID_TOOLS') or os.path.expanduser('~/android-tools'), 'sdk/platform-tools/adb.exe'), '-s', 'emulator-' + port]
def adb(*a, raw=False):
    r = subprocess.run(ADB + list(a), capture_output=True).stdout
    return r if raw else r.decode('utf-8', 'replace')
sh = lambda c: adb('shell', c)
def shot(n): open(os.path.join(out, port + '-' + n + '.png'), 'wb').write(adb('exec-out', 'screencap', '-p', raw=True))
def nodes():
    sh('uiautomator dump /sdcard/u.xml'); return re.findall(r'<node [^>]*>', sh('cat /sdcard/u.xml'))
def find(t, tries=4):
    for _ in range(tries):
        ns = nodes()
        for n in [x for x in ns if 'text="%s"' % t in x or 'content-desc="%s"' % t in x] or ns:
            v = re.search(r' text="([^"]*)"', n).group(1) or re.search(r'content-desc="([^"]*)"', n).group(1)
            if v.strip().startswith(t):
                b = list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', n).group(1))))
                if b[2] > b[0] and b[3] > b[1]: return (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
        if _: sh('input swipe 500 600 500 250 300')  # potrebbe essere più in basso
        time.sleep(.7)
    return None
def tap(t):
    p = find(t); print(port, 'tocco', t, p, flush=True)
    if p: sh('input tap %d %d' % p); time.sleep(1.2)
    return p
if __name__ != "__main__": raise SystemExit
pics = os.path.abspath('tools/prova').replace('\\', '/')
adb('emu', 'virtualscene-image', 'wall', pics + '/codice.png')
sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation ' + os.environ.get('RUOTA', '0')); time.sleep(1)
sh('logcat -c'); sh('am force-stop it.casa.frigo'); sh('pm clear it.casa.frigo')
for p in ('CAMERA', 'POST_NOTIFICATIONS'): sh('pm grant it.casa.frigo android.permission.' + p)
sh('am start -W -n it.casa.frigo/.MainActivity'); time.sleep(2)
tap('Scansiona'); print(port, 'modulo:', find('Metti via')); shot('1')
adb('emu', 'virtualscene-image', 'wall', pics + '/data.png')
tap('Leggi la data'); time.sleep(2); shot('2'); tap('Leggi'); time.sleep(3); shot('3')
tap('Aggiungi'); time.sleep(1); shot('4')
# Prodotto che scade domani: il pop-up deve comparire da solo.
tap('Frigo'); tap('Aggiungi senza codice'); tap('Pesce'); tap('Aggiungi'); time.sleep(1); shot('5')
print(port, 'pop-up:', find('Ho visto'))
tap('Pesce al forno'); shot('6'); sh('input keyevent 4'); time.sleep(1)
print(port, 'indietro torna al pop-up:', find('Ho visto'))
sh('input keyevent 3'); adb('root'); time.sleep(3)
print(port, 'sveglia:', 'it.casa.frigo' in sh('dumpsys alarm'))
sh('am broadcast -n it.casa.frigo/.AlertReceiver'); time.sleep(2); sh('cmd statusbar expand-notifications || service call statusbar 1'); time.sleep(1.5); shot('7')
print(port, 'notifica:', re.findall(r'android.text=.*', sh('dumpsys notification --noredact'))[:3] if 'it.casa.frigo' in sh('dumpsys notification') else None)
sh('service call statusbar 2'); sh('am force-stop it.casa.frigo'); sh('am start -W -n it.casa.frigo/.MainActivity'); time.sleep(3); shot('8')
# Spegnimento brusco subito dopo un'aggiunta: il prodotto deve restare.
time.sleep(1); sh('input keyevent 4'); time.sleep(1)
tap('Aggiungi senza codice'); tap('Carote')
p = find('Aggiungi'); sh('input tap %d %d; sleep 0.4; am force-stop it.casa.frigo' % p)
sh('am start -W -n it.casa.frigo/.MainActivity'); time.sleep(3)
print(port, 'dopo spegnimento brusco:', find('Carote')); shot('9')
print(port, 'errori:', [l for l in sh('logcat -d').splitlines() if 'FATAL' in l or 'CONSOLE' in l or 'ricerca fallita' in l][:5])
