import { FormikValues } from 'formik';
import { ChangeEvent, DragEvent, useCallback, useState } from 'react';
import { Accordion, Form } from 'react-bootstrap';

interface IProps {
  active?: boolean;
  errors: Record<string, string>;
  handleChange: (e: ChangeEvent) => void;
  onChange: (deck: string) => void;
  onExpand: () => void;
  values: FormikValues;
}

export default function DeckList({
  active = false,
  errors,
  handleChange,
  onChange,
  onExpand,
  values
}: IProps) {
  const [activeKey, setActiveKey] = useState('deck');
  const [dragging, setDragging] = useState(false);
  const [dropError, setDropError] = useState(false);
  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setDragging(true);
    setDropError(false);
  }, []);
  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);

      const { files } = e.dataTransfer;

      if (files.length !== 1) {
        setDropError(true);
        return;
      }

      const [file] = files;

      if (!file.type.startsWith('text/')) {
        setDropError(true);
        return;
      }

      const reader = new FileReader();

      reader.onload = (readEvent) =>
        onChange(readEvent.target?.result as string);
      reader.onerror = () => setDropError(true);

      reader.readAsText(file, 'utf-8');
    },
    [onChange]
  );
  const handleDragExit = useCallback(() => setDragging(false), []);

  return (
    <Accordion activeKey={active ? activeKey : null}>
      <Accordion.Item eventKey="deck">
        <Accordion.Header
          onClick={() => {
            onExpand();
            setActiveKey('deck');
          }}
        >
          Decklist
        </Accordion.Header>
        <Accordion.Body>
          <Form.Group>
            <Form.Label>Paste or Drop Decklist w/ Set IDs</Form.Label>
            <Form.Control
              as="textarea"
              className={
                dropError
                  ? 'border-danger border-5'
                  : dragging
                    ? 'border-success border-5'
                    : 'border-primary border-5'
              }
              isInvalid={Boolean(errors.deck)}
              name="deck"
              onChange={handleChange}
              onDragExit={handleDragExit}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              placeholder="// comments are ignored
4 Angel's Trumpet (ulg)
2 Arc Spitter (snc)"
              rows={10}
              value={values.deck}
            />
            <Form.Control.Feedback type="invalid">
              {errors.deck}
            </Form.Control.Feedback>
          </Form.Group>
        </Accordion.Body>
      </Accordion.Item>
    </Accordion>
  );
}
