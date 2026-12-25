import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import type { VisualConceptualPayload } from '../../engine/answerEvaluator';

export interface GeometricPlaneSvgProps {
  config: NonNullable<VisualConceptualPayload['svgConfig']>;
  showTransformed?: boolean;
  size?: number;
}

const VIEWBOX = 280;
const PADDING = 24;
const DRAW_SIZE = VIEWBOX - PADDING * 2;

function computeArrowPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  headLength = 10,
  headWidth = 5.5
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return '';
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const baseX = x2 - ux * headLength;
  const baseY = y2 - uy * headLength;
  const leftX = baseX + px * headWidth;
  const leftY = baseY + py * headWidth;
  const rightX = baseX - px * headWidth;
  const rightY = baseY - py * headWidth;
  return `${x2.toFixed(1)},${y2.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${rightX.toFixed(1)},${rightY.toFixed(1)}`;
}

export function GeometricPlaneSvg({
  config,
  showTransformed = false,
  size = 280,
}: GeometricPlaneSvgProps) {
  const range = Math.max(1, Math.ceil(config.gridRange));
  const stepPx = DRAW_SIZE / (range * 2);
  const cx = VIEWBOX / 2;
  const cy = VIEWBOX / 2;

  const toSvgX = (x: number) => cx + x * stepPx;
  const toSvgY = (y: number) => cy - y * stepPx;

  const gridValues = Array.from({ length: range * 2 + 1 }, (_, i) => i - range);
  const vectors = config.vectors ?? [];
  const matrix = config.matrix2x2;

  return (
    <View className="items-center rounded-2xl border border-slate-800 bg-slate-950/90 p-3">
      <Svg width={size} height={size} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}>
        <Rect x={0} y={0} width={VIEWBOX} height={VIEWBOX} rx={12} fill="#0B1120" />

        {/* Grid lines */}
        <G>
          {gridValues.map((val) => {
            const px = toSvgX(val);
            const py = toSvgY(val);
            const isAxis = val === 0;
            return (
              <G key={val}>
                <Line
                  x1={px}
                  y1={PADDING}
                  x2={px}
                  y2={VIEWBOX - PADDING}
                  stroke={isAxis ? '#475569' : '#1E293B'}
                  strokeWidth={isAxis ? 1.8 : 1}
                />
                <Line
                  x1={PADDING}
                  y1={py}
                  x2={VIEWBOX - PADDING}
                  y2={py}
                  stroke={isAxis ? '#475569' : '#1E293B'}
                  strokeWidth={isAxis ? 1.8 : 1}
                />
              </G>
            );
          })}
        </G>

        {/* Numeric ticks */}
        <G>
          {gridValues
            .filter((val) => val !== 0 && (range <= 5 || val % 2 === 0))
            .map((val) => (
              <G key={`tick-${val}`}>
                <SvgText
                  x={toSvgX(val)}
                  y={cy + 13}
                  fill="#64748B"
                  fontSize={9}
                  textAnchor="middle"
                >
                  {val}
                </SvgText>
                <SvgText
                  x={cx - 10}
                  y={toSvgY(val) + 3}
                  fill="#64748B"
                  fontSize={9}
                  textAnchor="end"
                >
                  {val}
                </SvgText>
              </G>
            ))}
          <SvgText x={VIEWBOX - PADDING + 6} y={cy + 3} fill="#94A3B8" fontSize={10} fontWeight="bold">
            X
          </SvgText>
          <SvgText x={cx} y={PADDING - 6} fill="#94A3B8" fontSize={10} fontWeight="bold" textAnchor="middle">
            Y
          </SvgText>
        </G>

        {/* Original vectors */}
        {vectors.map((vec, idx) => {
          const x2 = toSvgX(vec.x);
          const y2 = toSvgY(vec.y);
          const isZero = Math.abs(vec.x) < 1e-6 && Math.abs(vec.y) < 1e-6;
          return (
            <G key={`vec-${idx}`}>
              {isZero ? (
                <Circle cx={cx} cy={cy} r={5} fill={vec.color} />
              ) : (
                <>
                  <Line
                    x1={cx}
                    y1={cy}
                    x2={x2}
                    y2={y2}
                    stroke={vec.color}
                    strokeWidth={2.8}
                  />
                  <Polygon points={computeArrowPoints(cx, cy, x2, y2)} fill={vec.color} />
                </>
              )}
              <SvgText
                x={x2 + (vec.x >= 0 ? 7 : -7)}
                y={y2 + (vec.y >= 0 ? -7 : 13)}
                fill={vec.color}
                fontSize={10}
                fontWeight="bold"
                textAnchor={vec.x >= 0 ? 'start' : 'end'}
              >
                {vec.label}
              </SvgText>
            </G>
          );
        })}

        {/* Transformed vectors T(v) */}
        {showTransformed && matrix
          ? vectors.map((vec, idx) => {
              const tx = matrix[0][0] * vec.x + matrix[0][1] * vec.y;
              const ty = matrix[1][0] * vec.x + matrix[1][1] * vec.y;
              const x2 = toSvgX(tx);
              const y2 = toSvgY(ty);
              const isZero = Math.abs(tx) < 1e-6 && Math.abs(ty) < 1e-6;
              return (
                <G key={`tvec-${idx}`}>
                  {isZero ? (
                    <Circle
                      cx={cx}
                      cy={cy}
                      r={6.5}
                      stroke="#34D399"
                      strokeWidth={2.4}
                      fill="rgba(52,211,153,0.2)"
                    />
                  ) : (
                    <>
                      <Line
                        x1={cx}
                        y1={cy}
                        x2={x2}
                        y2={y2}
                        stroke="#34D399"
                        strokeWidth={2.6}
                        strokeDasharray="5,3"
                      />
                      <Polygon points={computeArrowPoints(cx, cy, x2, y2)} fill="#34D399" />
                    </>
                  )}
                  <SvgText
                    x={x2 + (tx >= 0 ? 7 : -7)}
                    y={y2 + (ty >= 0 ? 14 : -8)}
                    fill="#34D399"
                    fontSize={10}
                    fontWeight="bold"
                    textAnchor={tx >= 0 ? 'start' : 'end'}
                  >
                    {isZero ? `T(${vec.label})=(0,0)` : `T(${vec.label})`}
                  </SvgText>
                </G>
              );
            })
          : null}

        <Circle cx={cx} cy={cy} r={3} fill="#E2E8F0" />
      </Svg>

      {matrix ? (
        <View className="mt-2 flex-row items-center gap-3">
          <Text className="font-mono text-[11px] text-slate-400">
            T = [[{matrix[0][0]}, {matrix[0][1]}], [{matrix[1][0]}, {matrix[1][1]}]]
          </Text>
          {showTransformed ? (
            <Text className="text-[11px] font-bold text-emerald-300">● T(v) proyectado</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
