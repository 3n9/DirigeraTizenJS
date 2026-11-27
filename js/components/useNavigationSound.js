import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import NavigationSound from '../navigation-sound.js';

// Audible feedback for remote keys (js/navigation-sound.js), following the settings and
// muted while the app is hidden. Returns the sound object: play(kind, repeat), configure, test.
export function useNavigationSound(settings, onError) {
    const sound = useRef(null);
    if (!sound.current) sound.current = NavigationSound.create(window, onError);
    useLayoutEffect(() => {
        sound.current.configure(settings.navigationSounds, settings.navigationSoundLevel);
    }, [settings.navigationSounds, settings.navigationSoundLevel]);
    useEffect(() => {
        const audio = sound.current;
        const visibility = () => audio.setVisible(!document.hidden);
        visibility();
        document.addEventListener('visibilitychange', visibility);
        return () => {
            document.removeEventListener('visibilitychange', visibility);
            audio.dispose();
        };
    }, []);
    return sound.current;
}
