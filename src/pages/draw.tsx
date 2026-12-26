import pluralize from 'pluralize';
import { sampleSize, uniqueId } from 'lodash';
import { FormikErrors, useFormik } from 'formik';
import { Fragment, useState } from 'react';
import { faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Card, Col, Container, Form, Row } from 'react-bootstrap';

import DeckList from '../components/DeckList';
import MagicHand from '../components/MagicHand';
import DrawStats from '../components/DrawStats';
import { CardIdentifier, DeckEntry, DrawPageForm } from '../types';
import { cardKey, fetchCards } from '../utils/scryfall';
import { parseDeckList } from '../utils/deck';
import { getPageTitle } from '../utils';

export function Component() {
  const [loading, setLoading] = useState(false);
  const [hands, setHands] = useState<DeckEntry[][]>([]);
  const [hideDeckList, setHideDeckList] = useState(false);
  const { errors, values, handleSubmit, handleChange, setFieldValue } =
    useFormik({
      initialValues: {
        deck: '',
        drawCount: 100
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
        const cards = parseDeckList(deck);

        // one lookup per distinct printing, however many copies the deck runs
        const identifiers = [
          ...new Map(
            cards.map(({ name, set }): [string, CardIdentifier] => [
              cardKey(name, set),
              { name, set }
            ])
          ).values()
        ];

        setLoading(true);
        setHideDeckList(true);

        const cardInfo = await fetchCards(identifiers);

        const tempDeck: DeckEntry[] = [];

        for (const { name, set, count } of cards) {
          const info = cardInfo.get(cardKey(name, set));

          if (!info) {
            console.error(`Failed to fetch card info for ${name}`);
          }

          const newCard: DeckEntry = {
            name,
            set: set ?? '',
            id: 'throwaway',
            image: info?.image_uris?.png ?? '',
            color: info?.color_identity?.join?.('') ?? '',
            type: info?.type_line ?? 'Unknown'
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
