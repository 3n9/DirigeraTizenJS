import { useEffect, useRef } from 'preact/hooks';
import { groupedFingerprint } from '../../rows.js';
import { deviceCounts } from '../../tree.js';
import { Icon } from '../Icon.jsx';

// One row of the inventory tree. The focused node is kept in view; the first one scrolls the
// panel to the top, so the connection details above the tree are visible again.
function TreeNode({ node, focused, first, onClick }) {
    const element = useRef(null);
    useEffect(() => {
        if (!focused || !element.current) return;
        const panel = element.current.closest ? element.current.closest('.panel') : null;
        if (first && panel) panel.scrollTop = 0;
        else if (element.current.scrollIntoView) element.current.scrollIntoView({ block: 'nearest' });
    }, [focused]);
    const marker = node.kind === 'group' ? (node.expanded ? '▾' : '▸') : '';
    const className = 'tree-node ' + node.kind + (focused ? ' focused' : '') + (node.dim ? ' dim' : '') + (node.on ? ' on' : '');
    return (
        <div ref={element} class={className} role={node.kind === 'group' ? 'button' : null} onClick={onClick}>
            <span class="tree-marker">{marker}</span>
            {node.icon ? <span class="tree-icon"><Icon name={node.icon} /></span> : null}
            <span class="tree-title">{node.title}</span>
            <span class="tree-detail">{node.detail}</span>
            {typeof node.battery === 'number' ? (
                <span class={'tree-battery' + (node.lowBattery ? ' low' : '')} title={node.lowBattery ? 'Battery low' : 'Battery'}>
                    <Icon name={node.lowBattery ? 'batteryLow' : 'battery'} />{node.battery + '%'}
                </span>
            ) : null}
        </div>
    );
}

function InventoryTree({ nodes, focusedIndex, onClickNode }) {
    return (
        <div class="tree" role="tree">
            {nodes.map((node, index) => (
                <TreeNode key={node.key} node={node} focused={index === focusedIndex} first={index === 0}
                    onClick={() => onClickNode(node, index)} />
            ))}
        </div>
    );
}

export function DirigeraPanel({ state, tree, focusedNode, onClickNode }) {
    const { settings, proposed, inventory } = state;
    const connection = settings.token ? ['Paired', 'ok'] : settings.fingerprint ? ['Certificate trusted · pair next', 'busy'] : ['Not paired', 'off'];
    const step = !settings.address ? 'Find the hub or enter its address.'
        : !settings.fingerprint ? 'Check the hub, then trust its certificate.'
            : !settings.token ? 'Start pairing, then press the action button on the hub.' : null;
    return (
        <>
            <div class="status-card">
                <div class={'status-line ' + connection[1]}><span class="dot" />{connection[0]}</div>
                {state.pairing.phase === 'waiting'
                    ? <p class="status">Press the action button on your DIRIGERA hub. Pairing completes automatically.</p> : null}
                {step && state.pairing.phase === 'idle' ? <p class="next-step">Next: {step}</p> : null}
                <dl class="facts">
                    <dt>Hub</dt><dd>{settings.address || 'Not selected'}</dd>
                    <dt>Certificate</dt><dd>{settings.fingerprint ? 'Pinned' : 'Not trusted'}</dd>
                </dl>
                {settings.fingerprint ? <p class="fingerprint">SHA-256 {groupedFingerprint(settings.fingerprint)}</p> : null}
                {proposed ? <p class="fingerprint">Seen certificate: {groupedFingerprint(proposed.fingerprint)}</p> : null}
            </div>
            {inventory ? [
                <h2 key="heading">Rooms and devices<span class="section-detail">
                    {inventory.rooms.length + ' rooms · ' + deviceCounts(inventory).devices + ' devices · ' + inventory.scenes.length + ' scenes' +
                        (deviceCounts(inventory).lowBattery ? ' · ' + deviceCounts(inventory).lowBattery + ' low battery' : '')}</span></h2>,
                <InventoryTree key="tree" nodes={tree} focusedIndex={focusedNode} onClickNode={onClickNode} />
            ] : null}
        </>
    );
}
