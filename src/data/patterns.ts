// Fixes that repeat across services. Do the how-to once, then tick it off for each service.
// Ticking a service here ticks that service's matching level in its own guide.
import type { StageId } from './guides';
import type { Service } from './services';

export interface Pattern {
  id: string;
  title: string;
  why: string;
  stage?: StageId;                 // the guide level this fix completes
  steps: string[];                 // the shared how-to, written once
  appliesTo?: (s: Service, viaSso: boolean) => boolean;
  link?: { href: string; label: string };
}

export const PATTERNS: Pattern[] = [
  {
    id: 'setup',
    title: 'Set up your Plan B address and code app',
    why: 'Every other fix needs somewhere new to point to. Do this once, before anything else.',
    steps: [
      'Pick the address your accounts will move to: an email on your own domain is best, because you can move it between providers later.',
      'Make sure that new address has its own recovery phone and recovery codes, and does not depend on your old inbox.',
      'Move your two-step codes into an authenticator app that is not tied to your old email account.',
    ],
    link: { href: 'authenticator/', label: 'Back up your authenticator codes' },
  },
  {
    id: 'backup',
    title: 'Add a second way in',
    why: 'If you change things before you have a backup, one mistake can lock you out.',
    stage: 'backup',
    steps: [
      'Open the service\'s security settings.',
      'If you only sign in with a "Continue with" button, set a password.',
      'Turn on two-step sign-in with your authenticator app.',
      'Save the recovery codes in your password manager or on paper, not in your inbox.',
    ],
  },
  {
    id: 'sso',
    title: 'Replace "Continue with Google" sign-ins',
    why: 'These accounts have no password. If the mail account goes, so do they, instantly.',
    stage: 'detach',
    appliesTo: (s, viaSso) => viaSso || !!s.googleSso,
    steps: [
      'In the service, set a password or add a passkey, and check you can sign in with it in a private window.',
      'Change the account email to your Plan B address if the service allows it.',
      'Then remove the service from the list of apps connected to your mail account (in its security settings, under third-party connections).',
    ],
  },
  {
    id: 'email',
    title: 'Change the login email',
    why: 'Password resets and sign-in codes go to the login email. Point it at your Plan B address.',
    stage: 'detach',
    steps: [
      'Open the service\'s account or profile settings and find Email.',
      'Add or change to your Plan B address and confirm it from the message the service sends.',
      'Make the new address primary, then remove the old one.',
    ],
  },
  {
    id: 'harden',
    title: 'Add a passkey and drop SMS-only codes',
    why: 'Passkeys can\'t be phished, and SIM swaps make text-message codes the weakest link.',
    stage: 'harden',
    steps: [
      'In the service\'s security settings, add a passkey if it is offered.',
      'If text messages are your only second step, add the authenticator app and then remove SMS.',
      'Sign out of devices you no longer use.',
    ],
  },
];
