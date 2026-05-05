import pluralize from 'pluralize';
import { sampleSize, uniqueId } from 'lodash';
import { FormikErrors, useFormik } from 'formik';
import { Fragment, useRef, useState } from 'react';
import { faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Card,
  Col,
  Container,
  Form,
  ProgressBar,
  Row
} from 'react-bootstrap';

import DeckList from '../components/DeckList';
import MagicHand from '../components/MagicHand';
import DrawStats from '../components/DrawStats';
import { CardInfoResponse, DeckEntry, DrawPageForm } from '../types';
import { getPageTitle } from '../utils';

export function Component() {
  const cardInfoMap = useRef<Map<string, CardInfoResponse>>(new Map());
  const [loading, setLoading] = useState(false);
  const [hands, setHands] = useState<DeckEntry[][]>([]);
  const [hideDeckList, setHideDeckList] = useState(false);
  const [loadProgress, setLoadProgress] = useState<number>();
  const { errors, values, handleSubmit, handleChange, setFieldValue } =
    useFormik({
      initialValues: {
        deck: '',
        drawCount: 1
      },
      validate: ({ deck, drawCount }) => {
        const result: FormikErrors<DrawPageForm> = {};

        if (!deck) {
          result.deck = 'Deck cannot be empty!';
        }

        if (isNaN(drawCount) || drawCount < 1 || drawCount > 10000) {
          result.drawCount = 'Draw count must be between 1 and 10k';
        }

        return result;
      },
      onSubmit: async ({ deck, drawCount }) => {
        setLoading(true);
        setLoadProgress(0);
        setHideDeckList(true);

        let index = 0;
        const tempDeck: DeckEntry[] = [];
        const cards = deck.split('\n').map((line) => line.trim().split(/\s+/));

        for (const card of cards) {
          const [rawCount, ...rest] = card;
          let [set, ...names] = rest.reverse();
          const setTest = parseInt(set, 10);

          // MTG Arena has set numbers at the end, handle that
          if (!isNaN(setTest)) {
            [set, ...names] = names;
          }

          const count = parseInt(rawCount, 10);

          // ensure count is a valid number
          if (isNaN(count)) {
            continue;
          }

          // reassemble card name from remaining chunks
          const name = names.reverse().join(' ');
          let cardInfo: CardInfoResponse | undefined;

          // fetch card info from cache or Scryfall API
          setLoadProgress((index++ / cards.length) * 1e2);
          if (cardInfoMap.current.has(`${name} ${set}`)) {
            cardInfo = cardInfoMap.current.get(`${name} ${set}`);
          } else {
            try {
              const cardInfoResponse = await fetch(
                `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}&set=${encodeURIComponent(set.replace(/[()]/g, ''))}`
              );
              cardInfo =
                (await cardInfoResponse.json()) as unknown as CardInfoResponse;

              // cache Scryfall data
              cardInfoMap.current.set(`${name} ${set}`, cardInfo);
            } catch {
              // no-op
              console.error(`Failed to fetch card info for ${name}`);
            }
          }

          const newCard: DeckEntry = {
            name,
            set,
            id: 'throwaway',
            image: cardInfo?.image_uris?.png ?? '',
            color: cardInfo?.color_identity?.join?.('') ?? '',
            type: cardInfo?.type_line ?? 'Unknown'
          };

          for (let i = 0; i < count; i++) {
            tempDeck.push({
              ...newCard,
              id: uniqueId()
            });
          }
        }

        setHands((hands) => {
          const result = [...hands];

          setLoading(false);

          for (let i = 0; i < drawCount; i++) {
            result.push(sampleSize(tempDeck, 7));
          }

          return result;
        });
      }
    });

  return (
    <Fragment>
      <title>{getPageTitle('Draw Hands')}</title>
      <Card body>
        <Card.Title>Draw Hands</Card.Title>
        <Form onSubmit={handleSubmit}>
          <DeckList
            active={!hideDeckList}
            errors={errors}
            handleChange={handleChange}
            onChange={(val) => setFieldValue('deck', val)}
            onExpand={() => setHideDeckList((val) => !val)}
            values={values}
          />
          <Form.Group>
            <Form.Label>Hands to Draw</Form.Label>
            <Form.Control
              isInvalid={Boolean(errors.drawCount)}
              max={10000}
              min={1}
              name="drawCount"
              onChange={handleChange}
              step={1}
              type="number"
              value={values.drawCount}
            />
            <Form.Control.Feedback type="invalid">
              {errors.drawCount}
            </Form.Control.Feedback>
          </Form.Group>
          <Form.Group className="my-2">
            <Button type="submit" variant="primary">
              Draw {values.drawCount} {pluralize('Hand', values.drawCount)}
            </Button>
          </Form.Group>
        </Form>
        <Container>
          {loading ? (
            <Row>
              <Col className="text-center my-2" xs={12}>
                <h3>Loading Card Data...</h3>
                <FontAwesomeIcon icon={faSpinner} size="3x" spin />
                <ProgressBar
                  animated
                  className="my-4"
                  label={`${Math.round(loadProgress ?? 0)}%`}
                  max={100}
                  min={0}
                  now={loadProgress}
                  striped
                />
              </Col>
            </Row>
          ) : hands.length ? (
            <Fragment>
              <DrawStats hands={hands} />
              <MagicHand hand={hands[hands.length - 1]} />
            </Fragment>
          ) : null}
        </Container>
      </Card>
    </Fragment>
  );
}
