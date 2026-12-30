import { useState } from 'preact/hooks';
import { ART, random } from './wallpaper-art.js';
import { chimneys } from './wallpaper-landscape.js';

const position = (x, y) => ({ left: x / 19.2 + '%', top: y / 10.8 + '%' });
const series = (count, draw) => Array.from({ length: count }, (_, index) => draw(index));

// A new sequence on each visit to Home. Keep offsets stable across minute ticks.
// Long quiet parts of the keyframes space out birds, traffic and shooting stars.
export function WallpaperDetails({ drawn: d }) {
    const [seed] = useState(() => Math.floor(Math.random() * 4294967296));
    const next = random(seed);
    const cycle = seconds => {
        const duration = (seconds * (0.85 + next() * 0.3)) / (0.5 + d.detail * 0.65);
        return { animationDuration: duration.toFixed(2) + 's', animationDelay: -(next() * duration).toFixed(2) + 's' };
    };
    const city = d.landscape === 'city';
    const lake = d.landscape === 'lake';
    const chimney = city ? ART.chimney : chimneys[d.landscape];
    const rain = d.precip && d.precip.kind === 'rain';
    const count = Math.ceil(8 * d.detail);
    const moonlight = d.phase === 'night';
    const reflection = moonlight ? d.moon.opacity * (d.moon.fraction || 0) : d.sun.opacity;
    const lightX = moonlight ? 1498 : d.sun.x * 19.2;
    return (
        <>
            {city && d.detail > 0.4 && (
                <div class="wp-lights" style={{ opacity: d.windows, color: d.windowColor }}>
                    {ART.towerLights.map((pane, index) => {
                        const timing = cycle(pane.period);
                        if (pane.rank > d.occupancy) return null;
                        const color = [d.windowColor, d.coolWindow, d.windowColor, d.warm][index % 4];
                        return <span key={index} style={{ left: pane.left, top: pane.top, color, ...timing }} />;
                    })}
                </div>
            )}
            {city &&
                ART.beacons.map(([x, y], i) => (
                    <i key={'beacon' + i} class="wp-beacon" style={{ ...position(x, y), ...cycle(6 + i) }} />
                ))}
            {city &&
                [0, 1].map(i => (
                    <i
                        key={'car' + i}
                        class={'wp-car wp-car-' + i}
                        style={{ ...cycle(29 + i * 13), color: d.coolWindow }}
                    />
                ))}
            {lake &&
                [0, 1].map(i => (
                    <div class="wp-glints" key={'water' + i} style={{ ...cycle(7 + i * 2), color: d.highlight }}>
                        <svg viewBox="0 0 1920 100" preserveAspectRatio="none" width="100%" height="100%">
                            <g opacity={reflection} fill={moonlight ? d.highlight : d.warm}>
                                {series(14, j => (
                                    <rect
                                        key={j}
                                        x={lightX - 70 + next() * 95}
                                        y={j * 7 + i * 3}
                                        width={12 + next() * 63}
                                        height={1 + next() * 3}
                                        rx="1"
                                    />
                                ))}
                            </g>
                            {series(24, j => (
                                <rect
                                    key={j}
                                    x={next() * 1920}
                                    y={next() * 96}
                                    width={16 + next() * 65}
                                    height={1 + next() * 2}
                                    rx="1"
                                />
                            ))}
                        </svg>
                    </div>
                ))}
            {lake &&
                rain &&
                series(Math.ceil(count * d.strength), i => (
                    <i
                        class="wp-ring"
                        key={'ring' + i}
                        style={{
                            ...position(next() * 1920, 990 + next() * 86),
                            ...cycle(4 / d.strength),
                            color: d.highlight
                        }}
                    />
                ))}
            {d.mist && <i class="wp-mist" style={{ ...cycle(42), color: d.highlight, top: lake ? '87%' : '89%' }} />}
            {d.smoke &&
                series(3, i => (
                    <i
                        class="wp-smoke"
                        key={'smoke' + i}
                        style={{
                            ...position(...chimney),
                            ...cycle(15 + i),
                            color: d.highlight,
                            '--downwind': d.wind.across * 0.35 + 'vw'
                        }}
                    />
                ))}
            {d.birds && (
                <svg class="wp-birds" viewBox="0 0 90 40" style={{ ...cycle(119), color: d.highlight }}>
                    <path d="M1 22q8 -3 13 3q4 -8 12 -7 M32 7q8 0 12 6q6 -7 14 -6 M60 28q6 0 12 6q5 -7 12 -6" />
                </svg>
            )}
            {d.stars > 0 && (
                <i class="wp-meteor" style={{ ...cycle(168), color: d.highlight, left: 20 + next() * 43 + '%' }} />
            )}
            {d.fireflies &&
                series(count, i => (
                    <i
                        class="wp-firefly"
                        key={'fly' + i}
                        style={{ ...position(next() * 1900, 980 + next() * 90), ...cycle(12), color: d.warm }}
                    />
                ))}
            {d.landscape === 'forest' &&
                d.wind.speed >= 2 &&
                [86, 335, 897, 1510, 1810].map((x, i) => (
                    <svg
                        class="wp-pine"
                        key={x}
                        viewBox="0 0 40 100"
                        preserveAspectRatio="none"
                        style={{
                            ...position(x, 985 + next() * 25),
                            ...cycle(8 - i * 0.5),
                            color: d.colors.front,
                            '--lean': d.wind.across * 0.43 + 'deg'
                        }}
                    >
                        <path d="M20 0L6 46H12L3 68H10L0 100H40L30 68H37L28 46H34Z" />
                        {d.condition === 'snow' && (
                            <path d="M20 0L11 30L20 25L29 30Z" fill={d.highlight} opacity=".55" />
                        )}
                    </svg>
                ))}
        </>
    );
}
