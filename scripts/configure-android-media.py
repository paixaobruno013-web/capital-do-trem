#!/usr/bin/env python3
"""Configura o WebView Android para permitir autoplay de mídia com áudio."""
from pathlib import Path
import re
import sys

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("android")
manifest = root / "app/src/main/AndroidManifest.xml"
if not manifest.is_file():
    raise SystemExit(f"AndroidManifest.xml não encontrado: {manifest}")
manifest_text = manifest.read_text(encoding="utf-8")
# Deep link usado pelo retorno OAuth do Google: capitaldotrem://auth/callback.
oauth_filter = """            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="capitaldotrem" android:host="auth" />
            </intent-filter>
"""
if "android:scheme=" + '"capitaldotrem"' not in manifest_text:
    activity_match = re.search(r"<activity\b[^>]*>", manifest_text)
    if not activity_match:
        raise SystemExit("Activity principal não encontrada no AndroidManifest.xml.")
    activity_tag = activity_match.group(0)
    if "android:launchMode=" not in activity_tag:
        updated_tag = activity_tag[:-1] + ' android:launchMode="singleTask">'
        manifest_text = manifest_text.replace(activity_tag, updated_tag, 1)
    manifest_text = re.sub(r"(</activity>)", oauth_filter + r"\1", manifest_text, count=1)
    print("Deep link OAuth Android registrado: capitaldotrem://auth/callback.")
required_permissions = [
    "android.permission.CAMERA",
    "android.permission.RECORD_AUDIO",
    "android.permission.MODIFY_AUDIO_SETTINGS",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    "android.permission.WAKE_LOCK",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
]
for permission in required_permissions:
    declaration = f'<uses-permission android:name="{permission}" />'
    if permission not in manifest_text:
        manifest_text = manifest_text.replace("<application", f"    {declaration}\n    <application", 1)
manifest.write_text(manifest_text, encoding="utf-8")
print("Permissões nativas de câmera, áudio, reprodução em segundo plano e localização declaradas no AndroidManifest.xml.")

# O plugin MediaSession fornece o serviço foreground mediaPlayback e a notificação
# de controles. Falhar fechado se a dependência instalada não trouxer esse serviço.
plugin_manifest = root.parent / "node_modules/@capgo/capacitor-media-session/android/src/main/AndroidManifest.xml"
if not plugin_manifest.is_file():
    raise SystemExit("Manifesto nativo do plugin MediaSession não encontrado; reprodução em segundo plano não pode ser garantida.")
plugin_text = plugin_manifest.read_text(encoding="utf-8")
for required in [
    'MediaSessionService',
    'android:foregroundServiceType="mediaPlayback"',
]:
    if required not in plugin_text:
        raise SystemExit(f"Serviço nativo MediaSession mediaPlayback ausente no plugin: {required}")
print("Serviço nativo MediaSession mediaPlayback verificado; permissões obrigatórias declaradas no manifesto do app.")

# No plugin 8.0.32, os handlers podem ser registrados antes de o serviço Android
# terminar de conectar. Nesse caso setActionHandler guarda os callbacks, mas não
# atualiza as ações da notificação quando o serviço finalmente fica pronto.
# Reaplica as ações ao concluir a conexão, sem alterar a API nem os dados do app.
plugin_java = root.parent / "node_modules/@capgo/capacitor-media-session/android/src/main/java/com/capgo/mediasession/MediaSessionPlugin.java"
service_java = root.parent / "node_modules/@capgo/capacitor-media-session/android/src/main/java/com/capgo/mediasession/MediaSessionService.java"
if not plugin_java.is_file() or not service_java.is_file():
    raise SystemExit("Fontes Android do plugin MediaSession não encontradas; não é seguro gerar controles nativos.")
plugin_source = plugin_java.read_text(encoding="utf-8")
service_source = service_java.read_text(encoding="utf-8")
if "public void updatePossibleActions()" not in service_source:
    raise SystemExit("A versão instalada do MediaSession não oferece updatePossibleActions; revisão manual necessária.")
connection_pattern = re.compile(
    r"(service\\.connectAndInitialize\\(MediaSessionPlugin\\.this,\\s*launchIntent\\);"
    r"\\s*updateServiceMetadata\\(\\);"
    r"\\s*updateServicePlaybackState\\(\\);"
    r"\\s*updateServicePositionState\\(\\);)"
)
connection_match = connection_pattern.search(plugin_source)
if not connection_match:
    if "service.updatePossibleActions();" not in plugin_source:
        raise SystemExit("Não foi possível localizar a conexão do serviço MediaSession para corrigir a corrida dos controles.")
else:
    after_connection = plugin_source[connection_match.end():connection_match.end()+120]
    if "service.updatePossibleActions();" not in after_connection:
        plugin_source = plugin_source[:connection_match.end()] + "\\n            service.updatePossibleActions();" + plugin_source[connection_match.end():]
        plugin_java.write_text(plugin_source, encoding="utf-8")
        print("Controles da notificação sincronizados após a conexão do serviço MediaSession.")
    else:
        print("Sincronização dos controles MediaSession já aplicada.")


matches = list(root.glob("app/src/main/java/**/MainActivity.java"))
if not matches:
    raise SystemExit("MainActivity.java não encontrado após npx cap add android")
path = matches[0]
source = path.read_text(encoding="utf-8")
pattern = r"(public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)"
replacement = r"""\1
    private volatile boolean storyCameraOpen = false;

    private class CapitalVolumeBridge {
        @android.webkit.JavascriptInterface
        public void setStoryCameraOpen(boolean open) {
            storyCameraOpen = open;
        }
    }

    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
            getBridge().getWebView().addJavascriptInterface(new CapitalVolumeBridge(), "CapitalVolumeBridge");
        }
    }

    @Override
    public boolean dispatchKeyEvent(android.view.KeyEvent event) {
        int key = event.getKeyCode();
        if (storyCameraOpen && event.getAction() == android.view.KeyEvent.ACTION_DOWN
                && (key == android.view.KeyEvent.KEYCODE_VOLUME_UP || key == android.view.KeyEvent.KEYCODE_VOLUME_DOWN)) {
            String direction = key == android.view.KeyEvent.KEYCODE_VOLUME_UP ? "in" : "out";
            if (getBridge() != null && getBridge().getWebView() != null) {
                String script = "window.dispatchEvent(new CustomEvent('capital:volume-key',{detail:{direction:'" + direction + "'}}));";
                getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript(script, null));
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }
"""
updated, count = re.subn(pattern, replacement, source, count=1)
if count != 1:
    raise SystemExit("Não foi possível localizar a classe MainActivity gerada pelo Capacitor.")
path.write_text(updated, encoding="utf-8")
print(f"Autoplay de mídia com áudio habilitado em {path}")
