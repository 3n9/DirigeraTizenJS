import { useLayoutEffect, useRef } from 'preact/hooks';
import { Icon } from '../Icon.jsx';

// A miniature of the theme: page, top bar with accent, a tile that is on and one that is off.
// Not useKeepInView: the card scrolls its whole group (or the panel top) into view instead.
function ThemeCard({ card, focused, onClick }) {
    const element = useRef(null);
    useLayoutEffect(() => {
        // before paint, so the panel does not jump
        const node = element.current;
        if (!focused || !node) return;
        // The first group scrolls the panel to the top, so the heading and the current theme show
        // again; other groups bring their title into view together with the card.
        const panel = node.closest ? node.closest('.panel') : null;
        if (card.line === 0 && panel) {
            panel.scrollTop = 0;
            return;
        }
        const group = node.closest ? node.closest('.theme-group') : null;
        const target = group || node;
        if (target.scrollIntoView) target.scrollIntoView({ block: 'nearest' });
    }, [focused, card.line]);
    const c = card.colors;
    const page =
        card.style === 'glass'
            ? 'radial-gradient(ellipse at 15% 15%, ' +
              c.glowA +
              ' 0%, transparent 70%), radial-gradient(ellipse at 90% 95%, ' +
              c.glowB +
              ' 0%, transparent 65%), ' +
              c.base
            : c.base;
    const className =
        'theme-card card-' + card.style + (focused ? ' focused' : '') + (card.selected ? ' selected' : '');
    return (
        <div ref={element} class={className} role="button" onClick={onClick}>
            <div class="theme-preview" style={{ background: page }}>
                <span class="preview-bar" style={{ background: c.surface }}>
                    <span style={{ background: c.accent }} />
                </span>
                <span class="preview-tile on" style={{ background: c.tileOn }}>
                    <span style={{ background: c.tileOnText }} />
                </span>
                <span class="preview-tile off" style={{ background: c.surface, borderColor: c.border }}>
                    <span style={{ background: c.muted }} />
                </span>
            </div>
            <div class="theme-name">
                {card.selected ? <Icon name="check" className="theme-check" /> : null}
                {card.title}
            </div>
        </div>
    );
}

export function ThemeGallery({ cards, focusedIndex, onClickNode }) {
    const groups = [];
    cards.forEach((card, index) => {
        const last = groups[groups.length - 1];
        if (last && last.group.id === card.group.id) last.items.push({ card, index });
        else groups.push({ group: card.group, items: [{ card, index }] });
    });
    return (
        <div class="theme-gallery">
            {groups.map(entry => (
                <div key={entry.group.id} class="theme-group">
                    <div class="theme-group-title">
                        {entry.group.label}
                        <span class="section-detail">{entry.group.note}</span>
                    </div>
                    <div class="theme-cards">
                        {entry.items.map(item => (
                            <ThemeCard
                                key={item.card.key}
                                card={item.card}
                                focused={item.index === focusedIndex}
                                onClick={() => onClickNode(item.card, item.index)}
                            />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
