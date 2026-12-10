import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FeaturesView } from '../src/options/views/FeaturesView';

describe('FeaturesView', () => {
  beforeEach(() => {
    // Polyfill HTMLDialogElement methods for jsdom
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    });
  });

  it('renders header, Start Here, Application Toolkit, Hidden Gems, and Privacy sections', () => {
    const onNavigate = vi.fn();
    render(<FeaturesView onNavigate={onNavigate} />);

    expect(screen.getByText('Discover happlied')).toBeTruthy();
    expect(screen.getByText('Get the most out of happlied')).toBeTruthy();
    expect(screen.getByText('Your Application Toolkit')).toBeTruthy();
    expect(screen.getByText('Little things that save you time')).toBeTruthy();
    expect(screen.getByText('Your data. Your rules.')).toBeTruthy();

    // 4 primary toolkit cards
    expect(screen.getByText('Smart Autofill')).toBeTruthy();
    expect(screen.getByText('AI Job Copilot')).toBeTruthy();
    expect(screen.getByText('Save Jobs Anywhere')).toBeTruthy();
    expect(screen.getByText('Application Tracker')).toBeTruthy();

    // 6 hidden gems
    expect(screen.getByText('Field Highlighting')).toBeTruthy();
    expect(screen.getByText('Copy Vault')).toBeTruthy();
    expect(screen.getByText('Gmail Applications')).toBeTruthy();
    expect(screen.getByText('Resume Import')).toBeTruthy();
    expect(screen.getByText('Multiple Profiles')).toBeTruthy();
    expect(screen.getByText('AI Re-extraction')).toBeTruthy();
  });

  it('navigates to valid Options sections from primary CTAs', () => {
    const onNavigate = vi.fn();
    render(<FeaturesView onNavigate={onNavigate} />);

    fireEvent.click(screen.getByRole('button', { name: /Complete profile/i }));
    expect(onNavigate).toHaveBeenCalledWith('import');

    fireEvent.click(screen.getByRole('button', { name: /Explore autofill/i }));
    expect(onNavigate).toHaveBeenCalledWith('personal');

    fireEvent.click(screen.getByRole('button', { name: /Explore AI tools/i }));
    expect(onNavigate).toHaveBeenCalledWith('settings');

    fireEvent.click(screen.getByRole('button', { name: /Explore saved jobs/i }));
    expect(onNavigate).toHaveBeenCalledWith('saved-jobs');

    fireEvent.click(screen.getByRole('button', { name: /Open tracker/i }));
    expect(onNavigate).toHaveBeenCalledWith('pipeline');

    fireEvent.click(screen.getByRole('button', { name: /Manage data in Settings/i }));
    expect(onNavigate).toHaveBeenCalledWith('settings');
  });

  it('opens Feature Detail Modal and Keyboard Shortcuts Modal', () => {
    const onNavigate = vi.fn();
    render(<FeaturesView onNavigate={onNavigate} />);

    // Open shortcuts modal
    fireEvent.click(screen.getByRole('button', { name: /Open keyboard shortcuts/i }));
    expect(screen.getByText('Instant 1-Click Autofill')).toBeTruthy();
    expect(screen.getAllByText('Alt + A').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    // Open detail modal via Learn more
    const learnMoreButtons = screen.getAllByRole('button', { name: 'Learn more' });
    fireEvent.click(learnMoreButtons[0]);
    expect(screen.getByText('What it does')).toBeTruthy();
    expect(screen.getByText('How to use it')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  });
});
