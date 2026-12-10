/*
 * Purpose: Features Discovery view ('Discover happlied') inside the Options Dashboard for exploring capabilities, workflows, and verified keyboard shortcuts.
 * Main exports/functions: FeaturesViewProps interface, FeaturesView component.
 * Connections: Imports featuresConfig.ts, Card, Button, Modal, and lucide-react icons; rendered by Options.tsx on activeSection === 'features'.
 * Assumptions/risks: Queries chrome.commands.getAll() when available to reflect live shortcut configuration, falling back to DEFAULT_SHORTCUTS.
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Briefcase,
  CheckCircle2,
  Copy,
  FileText,
  Highlighter,
  Keyboard,
  Mail,
  PanelRight,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import {
  DEFAULT_SHORTCUTS,
  FeatureActionDestination,
  FeatureDetail,
  FeatureIconKey,
  HIDDEN_GEMS,
  PRIVACY_INDICATORS,
  ShortcutItem,
  START_HERE_STEPS,
  TOOLKIT_FEATURES,
} from './featuresConfig';

export interface FeaturesViewProps {
  onNavigate: (section: FeatureActionDestination) => void;
}

interface ActiveFeatureModal {
  title: string;
  detail: FeatureDetail;
}

function renderFeatureIcon(icon: FeatureIconKey, size = 16): React.ReactNode {
  switch (icon) {
    case 'userCheck':
      return <UserCheck size={size} />;
    case 'zap':
      return <Zap size={size} />;
    case 'panelRight':
      return <PanelRight size={size} />;
    case 'sparkles':
      return <Sparkles size={size} />;
    case 'bookmarkPlus':
      return <BookmarkPlus size={size} />;
    case 'briefcase':
      return <Briefcase size={size} />;
    case 'highlighter':
      return <Highlighter size={size} />;
    case 'copy':
      return <Copy size={size} />;
    case 'mail':
      return <Mail size={size} />;
    case 'fileText':
      return <FileText size={size} />;
    case 'users':
      return <Users size={size} />;
    case 'refreshCw':
      return <RefreshCw size={size} />;
  }
}

export const FeaturesView: React.FC<FeaturesViewProps> = ({ onNavigate }) => {
  const [selectedFeature, setSelectedFeature] = useState<ActiveFeatureModal | null>(null);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(DEFAULT_SHORTCUTS);

  useEffect(() => {
    try {
      if (typeof chrome !== 'undefined' && chrome.commands?.getAll) {
        chrome.commands.getAll((cmds) => {
          if (chrome.runtime?.lastError || !Array.isArray(cmds)) return;
          const mapped: ShortcutItem[] = cmds
            .filter((c) => c.name === 'autofill_active_form' || Boolean(c.shortcut))
            .map((c) => {
              const fallback = DEFAULT_SHORTCUTS.find((d) => d.commandName === c.name);
              return {
                commandName: c.name || 'command',
                shortcut: c.shortcut || 'Not assigned',
                action: fallback?.action || c.description || c.name || 'Extension command',
                description:
                  fallback?.description ||
                  c.description ||
                  'Configured in chrome://extensions/shortcuts.',
              };
            });
          if (mapped.length > 0) {
            setShortcuts(mapped);
          }
        });
      }
    } catch {
      // Keep default manifest shortcuts outside extension runtime
    }
  }, []);

  const primaryAutofillShortcut =
    shortcuts.find((s) => s.commandName === 'autofill_active_form')?.shortcut || 'Alt + A';

  const handleAction = (destination?: FeatureActionDestination) => {
    if (destination) {
      setSelectedFeature(null);
      onNavigate(destination);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '980px' }}>
      {/* A. Page Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '12px',
          paddingBottom: '4px',
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: 'var(--f-h)',
              fontSize: '26px',
              fontWeight: 700,
              color: 'var(--text)',
              margin: 0,
              lineHeight: 1.2,
            }}
          >
            Discover happlied
          </h1>
          <p
            style={{
              margin: '6px 0 0 0',
              fontSize: '14px',
              color: 'var(--text-secondary)',
            }}
          >
            Small features. Smarter applications. Less repetitive work.
          </p>
        </div>

        <Button
          type="button"
          variant="soft"
          size="sm"
          onClick={() => setIsShortcutsOpen(true)}
          aria-label="Open keyboard shortcuts"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Keyboard size={14} />
          <span>Keyboard shortcuts</span>
        </Button>
      </div>

      {/* B. Section: Start Here */}
      <section aria-labelledby="features-start-here-heading">
        <div style={{ marginBottom: '12px' }}>
          <h2
            id="features-start-here-heading"
            style={{
              fontFamily: 'var(--f-h)',
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--text)',
              margin: 0,
            }}
          >
            Get the most out of happlied
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Three simple steps to make your next application easier.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '14px',
          }}
        >
          {START_HERE_STEPS.map((step) => {
            const stepShortcut =
              step.id === 'start-autofill' && primaryAutofillShortcut !== 'Not assigned'
                ? primaryAutofillShortcut
                : step.badge;

            return (
              <Card
                key={step.id}
                style={{
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'var(--m-bg)',
                        color: 'var(--m-t)',
                      }}
                    >
                      {renderFeatureIcon(step.icon, 16)}
                    </span>
                    {stepShortcut && (
                      <kbd
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: '6px',
                          background: 'var(--a-bg)',
                          color: 'var(--a-t)',
                          border: '1px solid var(--border)',
                          fontFamily: 'var(--f-b)',
                        }}
                      >
                        {stepShortcut}
                      </kbd>
                    )}
                  </div>

                  <h3
                    style={{
                      fontFamily: 'var(--f-h)',
                      fontSize: '15px',
                      fontWeight: 700,
                      color: 'var(--text)',
                      margin: 0,
                    }}
                  >
                    {step.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {step.description}
                  </p>
                </div>

                <div>
                  <Button
                    type="button"
                    variant={step.actionDestination ? 'primary' : 'soft'}
                    size="sm"
                    onClick={() => {
                      if (step.actionDestination) {
                        handleAction(step.actionDestination);
                      } else {
                        setSelectedFeature({
                          title: step.title,
                          detail: {
                            ...step.details,
                            shortcut:
                              step.id === 'start-autofill' ? primaryAutofillShortcut : step.details.shortcut,
                          },
                        });
                      }
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <span>{step.ctaLabel}</span>
                    <ArrowRight size={13} />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* C. Section: Your Application Toolkit */}
      <section aria-labelledby="features-toolkit-heading">
        <div style={{ marginBottom: '12px' }}>
          <h2
            id="features-toolkit-heading"
            style={{
              fontFamily: 'var(--f-h)',
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--text)',
              margin: 0,
            }}
          >
            Your Application Toolkit
          </h2>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '14px',
          }}
        >
          {TOOLKIT_FEATURES.map((feature) => (
            <Card
              key={feature.id}
              style={{
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '9px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'var(--m-bg)',
                        color: 'var(--m-t)',
                        flexShrink: 0,
                      }}
                    >
                      {renderFeatureIcon(feature.icon, 16)}
                    </span>
                    <div>
                      <h3
                        style={{
                          fontFamily: 'var(--f-h)',
                          fontSize: '16px',
                          fontWeight: 700,
                          color: 'var(--text)',
                          margin: 0,
                        }}
                      >
                        {feature.title}
                      </h3>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: 'var(--a-bg)',
                      color: 'var(--a-t)',
                    }}
                  >
                    {feature.category}
                  </span>
                </div>

                <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {feature.description}
                </p>

                <ul
                  style={{
                    margin: 0,
                    paddingLeft: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    fontSize: '12.5px',
                    color: 'var(--text)',
                    lineHeight: 1.45,
                  }}
                >
                  {feature.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border)',
                }}
              >
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleAction(feature.actionDestination)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <span>{feature.actionLabel}</span>
                  <ArrowRight size={13} />
                </Button>

                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() =>
                    setSelectedFeature({
                      title: feature.title,
                      detail: {
                        ...feature.details,
                        shortcut:
                          feature.id === 'smart-autofill' ? primaryAutofillShortcut : feature.details.shortcut,
                      },
                    })
                  }
                >
                  Learn more
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* D. Section: Hidden Gems */}
      <section aria-labelledby="features-hidden-gems-heading">
        <div style={{ marginBottom: '12px' }}>
          <h2
            id="features-hidden-gems-heading"
            style={{
              fontFamily: 'var(--f-h)',
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--text)',
              margin: 0,
            }}
          >
            Little things that save you time
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Useful capabilities you might not have discovered yet.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: '10px',
          }}
        >
          {HIDDEN_GEMS.map((gem) => (
            <div
              key={gem.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '7px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--a-bg)',
                    color: 'var(--a-t)',
                    flexShrink: 0,
                    marginTop: '1px',
                  }}
                >
                  {renderFeatureIcon(gem.icon, 14)}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text)' }}>{gem.title}</div>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    {gem.description}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedFeature({ title: gem.title, detail: gem.details })}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                Learn more
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* E. Section: Privacy & Control */}
      <section aria-labelledby="features-privacy-heading">
        <Card
          style={{
            padding: '18px 20px',
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '9px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--m-bg)',
                  color: 'var(--m-t)',
                }}
              >
                <ShieldCheck size={17} />
              </span>
              <div>
                <h2
                  id="features-privacy-heading"
                  style={{
                    fontFamily: 'var(--f-h)',
                    fontSize: '17px',
                    fontWeight: 700,
                    color: 'var(--text)',
                    margin: 0,
                  }}
                >
                  Your data. Your rules.
                </h2>
                <p style={{ margin: '2px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
                  happlied is designed to give you control over your career information, with local storage and
                  data-management tools.
                </p>
              </div>
            </div>

            <Button type="button" variant="soft" size="sm" onClick={() => handleAction('settings')}>
              Manage data in Settings
            </Button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '10px',
            }}
          >
            {PRIVACY_INDICATORS.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'var(--hover)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                }}
              >
                <CheckCircle2 size={15} style={{ color: 'var(--accent-active)', flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>{item.label}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{item.detail}</div>
                </div>
              </div>
            ))}
          </div>

          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            Your profile, resumes, and application records stay in local browser storage. If you choose to enable AI in
            Settings with your own API key, prompts containing the question or job text and relevant profile context are
            sent directly from your browser to your selected provider (Groq or Google Gemini).
          </p>
        </Card>
      </section>

      {/* Feature Detail Modal */}
      <Modal
        isOpen={Boolean(selectedFeature)}
        onClose={() => setSelectedFeature(null)}
        title={selectedFeature?.title || 'Feature Details'}
        maxWidth="540px"
        style={{
          background: 'var(--surface)',
          color: 'var(--text)',
          borderRadius: '16px',
          padding: '22px 24px',
          border: '1px solid var(--border)',
        }}
      >
        {selectedFeature && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {selectedFeature.detail.benefit}
            </p>

            {selectedFeature.detail.shortcut && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px' }}>
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Shortcut:</span>
                <kbd
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '6px',
                    background: 'var(--a-bg)',
                    color: 'var(--a-t)',
                    border: '1px solid var(--border)',
                    fontFamily: 'var(--f-b)',
                  }}
                >
                  {selectedFeature.detail.shortcut}
                </kbd>
              </div>
            )}

            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                What it does
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                {selectedFeature.detail.capabilities.slice(0, 3).map((cap) => (
                  <li key={cap}>{cap}</li>
                ))}
              </ul>
            </div>

            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                How to use it
              </div>
              <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                {selectedFeature.detail.howToUse.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px' }}>
              <Button type="button" variant="soft" size="sm" onClick={() => setSelectedFeature(null)}>
                Close
              </Button>
              {selectedFeature.detail.actionDestination && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleAction(selectedFeature.detail.actionDestination)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <span>{selectedFeature.detail.ctaLabel}</span>
                  <ArrowRight size={13} />
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* F. Keyboard Shortcuts Modal */}
      <Modal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
        title="Keyboard Shortcuts"
        maxWidth="520px"
        style={{
          background: 'var(--surface)',
          color: 'var(--text)',
          borderRadius: '16px',
          padding: '22px 24px',
          border: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
            Shortcuts configured for happlied. You can customize extension shortcuts in Chrome under{' '}
            <code>chrome://extensions/shortcuts</code>.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {shortcuts.map((item) => (
              <div
                key={item.commandName}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--hover)',
                }}
              >
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text)' }}>{item.action}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {item.description}
                  </div>
                </div>
                <kbd
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '6px',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    border: '1px solid var(--border)',
                    whiteSpace: 'nowrap',
                    fontFamily: 'var(--f-b)',
                  }}
                >
                  {item.shortcut}
                </kbd>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
            <Button type="button" variant="primary" size="sm" onClick={() => setIsShortcutsOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
