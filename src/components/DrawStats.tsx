import { ReactElement, useMemo } from 'react';
import { Cell, Legend, Pie, PieChart } from 'recharts';
import { Col, Container, ListGroup, Row } from 'react-bootstrap';

import { CardTypes, DataPoint, DeckEntry, ManaColors } from '../types';
import { manaHexColors, typeHexColors, typeMatches } from '../utils';

interface IProps {
  hands: DeckEntry[][];
}

const RADIAN = Math.PI / 180;

const renderInteriorLabel = ({
  cx,
  cy,
  name,
  midAngle,
  innerRadius,
  outerRadius,
  percent
  //eslint-disable-next-line @typescript-eslint/no-explicit-any
}: any) => {
  const radius =
    percent > 0 && percent < 0.1
      ? outerRadius + 25
      : innerRadius + (outerRadius - innerRadius) * 0.6;
  const x = cx + radius * Math.cos(-(midAngle ?? 0) * RADIAN);
  const y = cy + radius * Math.sin(-(midAngle ?? 0) * RADIAN);

  return (percent ?? 0) > 0 ? (
    <text
      alignmentBaseline="central"
      dominantBaseline="central"
      fill={
        (name === 'White' || name === 'Enchantment') && percent >= 0.1
          ? 'black'
          : 'white'
      }
      textAnchor="middle"
      x={x}
      y={y}
    >
      {`${((percent ?? 1) * 100).toFixed(0)}%`}
    </text>
  ) : null;
};

type LabelLineProps = {
  cx: number;
  cy: number;
  outerRadius: number;
  midAngle: number;
  percent: number;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderLabelLine = (props: any): ReactElement<SVGElement> => {
  const { cx, cy, outerRadius, midAngle, percent } = props as LabelLineProps;
  const innerLineRadius = outerRadius;
  const outerLineRadius = outerRadius + 10;

  const x1 = cx + innerLineRadius * Math.cos(-(midAngle ?? 0) * RADIAN);
  const y1 = cy + innerLineRadius * Math.sin(-(midAngle ?? 0) * RADIAN);
  const x2 = cx + outerLineRadius * Math.cos(-(midAngle ?? 0) * RADIAN);
  const y2 = cy + outerLineRadius * Math.sin(-(midAngle ?? 0) * RADIAN);

  return percent > 0 && percent < 0.1 ? (
    <polyline
      cx={0}
      cy={0}
      points={`${x1},${y1} ${x2},${y2}`}
      stroke="#ffffff"
      strokeWidth={2}
    />
  ) : (
    <line />
  );
};

export default function DrawStats({ hands }: IProps) {
  const colorPieData = useMemo<DataPoint[]>(() => {
    const result: DataPoint[] = [];
    const colorCount = new Map<ManaColors, number>();

    for (const hand of hands) {
      for (const card of hand) {
        for (const [value, key] of Object.entries(ManaColors)) {
          const color = Object.entries(ManaColors).find(
            (col) => col[0] === value
          );

          if (!color || !card.color.includes(color[1])) {
            continue;
          }

          if (!colorCount.has(key)) {
            colorCount.set(key, 0);
          }

          colorCount.set(key, (colorCount.get(key) ?? 0) + 1);
        }
      }
    }

    for (const [value, key] of Object.entries(ManaColors)) {
      result.push({
        name: value,
        value: colorCount.get(key) ?? 0
      });
    }

    return result;
  }, [hands]);
  const typePieData = useMemo<DataPoint[]>(() => {
    const result: DataPoint[] = [];
    const typeCount = new Map<CardTypes, number>();

    for (const hand of hands) {
      for (const card of hand) {
        for (const [value, key] of Object.entries(CardTypes)) {
          if (
            !card.type ||
            !typeMatches[value].some((typeString) =>
              card.type.includes(typeString)
            )
          ) {
            continue;
          }

          if (!typeCount.has(key)) {
            typeCount.set(key, 0);
          }

          typeCount.set(key, (typeCount.get(key) ?? 0) + 1);
        }
      }
    }

    for (const [value, key] of Object.entries(CardTypes)) {
      result.push({
        name: value,
        value: typeCount.get(key) ?? 0
      });
    }

    return result;
  }, [hands]);

  return hands.length ? (
    <Row className="my-2">
      <Col style={{ minHeight: 300 }} xs={12}>
        <h4>Statistics</h4>
        <Container fluid>
          <Row className="g-0">
            <Col className="text-center me-1 offset-sm-1" sm={5} xs={12}>
              <h5>By Color</h5>
              <PieChart height={300} responsive width="100%">
                <Pie
                  cx="50%"
                  cy="50%"
                  data={colorPieData}
                  dataKey="value"
                  isAnimationActive={false}
                  label={renderInteriorLabel}
                  labelLine={false}
                  outerRadius={100}
                >
                  {colorPieData.map((entry) => (
                    <Cell
                      fill={manaHexColors[entry.name]}
                      key={`cell-${entry.name}`}
                      name={entry.name}
                    />
                  ))}
                </Pie>
                <Legend />
              </PieChart>
            </Col>
            <Col className="text-center ms-1" sm={5} xs={12}>
              <h5>By Type</h5>
              <PieChart height={300} responsive width="100%">
                <Pie
                  cx="50%"
                  cy="50%"
                  data={typePieData}
                  dataKey="value"
                  isAnimationActive={false}
                  label={renderInteriorLabel}
                  labelLine={renderLabelLine}
                  outerRadius={100}
                >
                  {typePieData.map((entry) => (
                    <Cell
                      fill={typeHexColors[entry.name]}
                      key={`cell-${entry.name}`}
                      name={entry.name}
                    />
                  ))}
                </Pie>
                <Legend />
              </PieChart>
            </Col>
          </Row>
          <Row className="my-2">
            <Col xs={12}>
              <ListGroup>
                <ListGroup.Item>Total Draws: {hands.length}</ListGroup.Item>
              </ListGroup>
            </Col>
          </Row>
        </Container>
      </Col>
    </Row>
  ) : null;
}
