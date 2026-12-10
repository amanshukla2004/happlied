/*
 * Purpose: Options view for viewing, adding, editing, and deleting candidate achievements and honors.
 * Main exports/functions: AchievementsViewProps interface, AchievementsView component.
 * Connections: Rendered by Options.tsx; persists achievements to local storage and syncs to AnswerBank via Options.tsx.
 * Assumptions/risks: Persistence is delegated to Options.tsx callbacks.
 */
// @ts-nocheck

// 

import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';

export interface AchievementsViewProps {
  achievements: string[];
  onSaveAll: (next: string[]) => Promise<void>;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  achievements,
  onSaveAll,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [formError, setFormError] = useState('');

  const openAdd = () => {
    setEditingIndex(null);
    setText('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (index: number) => {
    setEditingIndex(index);
    setText(achievements[index] || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setFormError('Achievement description is required.');
      return;
    }
    const next = [...achievements];
    if (editingIndex !== null) {
      next[editingIndex] = trimmed;
    } else {
      next.push(trimmed);
    }
    await onSaveAll(next);
    setModalOpen(false);
  };

  const handleDelete = async (index: number) => {
    const next = achievements.filter((_, i) => i !== index);
    await onSaveAll(next);
  };

  return (
    <div className="view" id="v-achievements">
      <div className="row sp" style={{ marginBottom: '14px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Achievements &amp; Honors</h2>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            Awards, competitive programming milestones, speaking engagements, and honors.
          </p>
        </div>
        <Button onClick={openAdd}>Add achievement</Button>
      </div>

      {achievements.length === 0 ? (
        <div className="glass card empty" style={{ textAlign: 'center', padding: '36px' }}>
          <b>No achievements added yet</b>
          <p className="hint">Add awards, contest ranks, or import them from your resume.</p>
        </div>
      ) : (
        <div className="stack" style={{ gap: '10px' }}>
          {achievements.map((item, idx) => (
            <Card key={`${idx}-${item.slice(0, 24)}`}>
              <div className="row sp" style={{ gap: '12px', alignItems: 'center' }}>
                <div style={{ fontSize: '14.5px', lineHeight: 1.5, color: 'var(--text)' }}>
                  🏆 {item}
                </div>
                <div className="row" style={{ gap: '8px', flexShrink: 0 }}>
                  <Button variant="soft" size="sm" onClick={() => openEdit(idx)}>
                    Edit
                  </Button>
                  <Button
                    variant="soft"
                    size="sm"
                    aria-label={`Remove achievement ${idx + 1}`}
                    onClick={() => handleDelete(idx)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingIndex !== null ? 'Edit achievement' : 'Add achievement'}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="stack" style={{ margin: '16px 0' }}>
            <div>
              <label className="f" htmlFor="ach-text">Achievement *</label>
              <textarea
                className="in"
                id="ach-text"
                rows={3}
                placeholder="e.g. LeetCode Knight, top 3% in global contests"
                value={text}
                onChange={(e) => setText(e.target.value)}
                autoFocus
              />
            </div>
            {formError && <p className="hint err" role="alert">{formError}</p>}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: '12px' }}>
            <Button variant="soft" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
