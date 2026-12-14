// Hand-written sample guides. More guides will follow in this same shape.
// Status "Sample" means written by hand without a full check against the live help pages yet.

export type StageId = 'check' | 'backup' | 'detach' | 'harden' | 'exit';
export interface Stage { id: StageId; minutes: number; difficulty: 'Easy' | 'Medium' | 'Hard'; steps: string[]; source?: string; note?: string }
export interface Guide {
  serviceId: string;
  status: 'Verified' | 'Sourced' | 'Draft' | 'Sample';
  lastChecked: string;
  personal: Stage[];
  business: Stage[];
}

export const STAGE_META: Record<StageId, { title: string; goal: string }> = {
  check: { title: 'Check', goal: 'Find out how you sign in today.' },
  backup: { title: 'Back up', goal: 'Add a second way in before you change anything.' },
  detach: { title: 'Detach', goal: 'Move the login off your current inbox.' },
  harden: { title: 'Harden', goal: 'Add a passkey and drop weak recovery.' },
  exit: { title: 'Exit (optional)', goal: 'Take your data and close the account.' },
};

export const GUIDES: Guide[] = [
  {
    serviceId: 'github', status: 'Sample', lastChecked: '2026-12-08',
    personal: [
      { id: 'check', minutes: 2, difficulty: 'Easy', source: 'https://docs.github.com/en/account-and-profile',
        steps: ['Open Settings, then Emails, and note which address is marked Primary.', 'Open Settings, then Password and authentication, and note whether you have a password, 2FA and passkeys.'] },
      { id: 'backup', minutes: 5, difficulty: 'Easy', source: 'https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa',
        steps: ['If you have no password, set one under Password and authentication.', 'Turn on two-factor authentication with an authenticator app.', 'Download the recovery codes and store them away from your inbox.'] },
      { id: 'detach', minutes: 5, difficulty: 'Easy', source: 'https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-email-preferences',
        steps: ['Under Settings, then Emails, add your new address and verify it.', 'Choose the new address as Primary email address.', 'Change the backup email address to the new address too.', 'Remove the old address once you can sign in with the new one.'] },
      { id: 'harden', minutes: 3, difficulty: 'Easy', source: 'https://docs.github.com/en/authentication/authenticating-with-a-passkey',
        steps: ['Under Password and authentication, add a passkey.', 'Remove SMS as a 2FA method if you set it up.'] },
      { id: 'exit', minutes: 10, difficulty: 'Medium', source: 'https://docs.github.com/en/account-and-profile',
        steps: ['Under Settings, then Account, request an export of your account data.', 'Clone any repositories you want to keep.', 'Under Settings, then Account, choose Delete your account.'] },
    ],
    business: [
      { id: 'check', minutes: 5, difficulty: 'Easy', steps: ['List every organization you own and who else is an owner.', 'Check which address gets billing receipts under the organization billing settings.'], source: 'https://docs.github.com/en/organizations' },
      { id: 'backup', minutes: 5, difficulty: 'Easy', steps: ['Make sure at least two people have the Owner role.', 'Require two-factor authentication for all members.'], source: 'https://docs.github.com/en/organizations' },
      { id: 'detach', minutes: 10, difficulty: 'Medium', steps: ['Change the organization billing email to a company address you control.', 'Move personal repositories that belong to the business into the organization.'], source: 'https://docs.github.com/en/organizations' },
      { id: 'harden', minutes: 10, difficulty: 'Medium', steps: ['Review the third-party app access the organization allows.', 'Remove members and outside collaborators who no longer need access.'], source: 'https://docs.github.com/en/organizations' },
      { id: 'exit', minutes: 30, difficulty: 'Hard', steps: ['Transfer ownership of the organization or its repositories before you leave.', 'Offboard members and revoke tokens and deploy keys.'], source: 'https://docs.github.com/en/organizations' },
    ],
  },
  {
    serviceId: 'paypal', status: 'Sample', lastChecked: '2026-12-08',
    personal: [
      { id: 'check', minutes: 2, difficulty: 'Easy', source: 'https://www.paypal.com/myaccount/settings/', steps: ['Open Settings and look at the email addresses on the account and which one is primary.', 'Open the Security tab and note your 2-step verification method.'] },
      { id: 'backup', minutes: 5, difficulty: 'Easy', source: 'https://www.paypal.com/myaccount/settings/', steps: ['Confirm your phone number is current.', 'Turn on 2-step verification with an authenticator app if it is available to you.'] },
      { id: 'detach', minutes: 5, difficulty: 'Easy', source: 'https://www.paypal.com/myaccount/settings/', steps: ['In Settings, add your new email address and confirm it from the message PayPal sends.', 'Make the new address primary.', 'Remove the old address.'], note: 'Tell anyone who pays you by email address that it has changed.' },
      { id: 'harden', minutes: 3, difficulty: 'Easy', source: 'https://www.paypal.com/myaccount/settings/', steps: ['Add a passkey if PayPal offers it in your region.', 'Review the apps and sites with automatic payments and remove the ones you do not use.'] },
      { id: 'exit', minutes: 15, difficulty: 'Medium', source: 'https://www.paypal.com/myaccount/settings/', steps: ['Withdraw any balance to your bank.', 'Download your statements and activity.', 'In Settings, choose Close your account.'] },
    ],
    business: [
      { id: 'check', minutes: 5, difficulty: 'Easy', steps: ['List the users who can sign in to the business account and their permissions.'], source: 'https://www.paypal.com/myaccount/settings/' },
      { id: 'backup', minutes: 10, difficulty: 'Medium', steps: ['Add a second user with admin rights so the account does not depend on one person.'], source: 'https://www.paypal.com/myaccount/settings/' },
      { id: 'detach', minutes: 10, difficulty: 'Medium', steps: ['Change the primary email to a role address on your own domain, such as payments@yourcompany.'], source: 'https://www.paypal.com/myaccount/settings/' },
      { id: 'harden', minutes: 10, difficulty: 'Medium', steps: ['Rotate API credentials and remove ones that are not in use.'], source: 'https://developer.paypal.com' },
      { id: 'exit', minutes: 30, difficulty: 'Hard', steps: ['Settle disputes and pending payments, export reports for your accountant, then close the account.'], source: 'https://www.paypal.com/myaccount/settings/' },
    ],
  },
  {
    serviceId: 'amazon', status: 'Sample', lastChecked: '2026-12-08',
    personal: [
      { id: 'check', minutes: 2, difficulty: 'Easy', source: 'https://www.amazon.com/gp/css/homepage.html', steps: ['Open Your Account, then Login and security, and note the email and mobile number.'] },
      { id: 'backup', minutes: 5, difficulty: 'Easy', source: 'https://www.amazon.com/gp/css/homepage.html', steps: ['In Login and security, turn on 2-step verification with an authenticator app.', 'Add a backup method.'] },
      { id: 'detach', minutes: 3, difficulty: 'Easy', source: 'https://www.amazon.com/gp/css/homepage.html', steps: ['In Login and security, choose Edit next to Email and enter the new address.', 'Enter the code sent to the new address.'], note: 'Each Amazon country site can be a separate account. Repeat on each one you use.' },
      { id: 'harden', minutes: 3, difficulty: 'Easy', source: 'https://www.amazon.com/gp/css/homepage.html', steps: ['In Login and security, set up a passkey.', 'Sign out of devices you no longer use.'] },
      { id: 'exit', minutes: 20, difficulty: 'Medium', source: 'https://www.amazon.com/gp/help/customer/display.html', steps: ['Use Request Your Information to get a copy of your data.', 'Download any digital purchases you want to keep.', 'Follow the help page for closing your account; it removes every Amazon site that uses that login.'] },
    ],
    business: [
      { id: 'check', minutes: 5, difficulty: 'Easy', steps: ['If you sell or buy for a business, note which login owns the seller or business account.'], source: 'https://www.amazon.com/gp/css/homepage.html' },
      { id: 'backup', minutes: 10, difficulty: 'Medium', steps: ['Add a second admin user so the account does not depend on one person.'], source: 'https://www.amazon.com/gp/css/homepage.html' },
      { id: 'detach', minutes: 10, difficulty: 'Medium', steps: ['Move the primary contact to a role address on your own domain.'], source: 'https://www.amazon.com/gp/css/homepage.html' },
      { id: 'harden', minutes: 10, difficulty: 'Medium', steps: ['Review user permissions and remove people who have left.'], source: 'https://www.amazon.com/gp/css/homepage.html' },
      { id: 'exit', minutes: 30, difficulty: 'Hard', steps: ['Download tax and order reports before closing.'], source: 'https://www.amazon.com/gp/css/homepage.html' },
    ],
  },
  {
    serviceId: 'linkedin', status: 'Sample', lastChecked: '2026-12-08',
    personal: [
      { id: 'check', minutes: 2, difficulty: 'Easy', source: 'https://www.linkedin.com/help/linkedin', steps: ['Open Settings, then Sign in and security, and look at Email addresses.', 'Check whether you sign in with a password or through a connected mail account.'] },
      { id: 'backup', minutes: 5, difficulty: 'Easy', source: 'https://www.linkedin.com/help/linkedin', steps: ['Set a password if you only use a connected sign-in.', 'Turn on Two-step verification with an authenticator app.'] },
      { id: 'detach', minutes: 3, difficulty: 'Easy', source: 'https://www.linkedin.com/help/linkedin', steps: ['Under Email addresses, add the new address and confirm it.', 'Make it primary and remove the old one.'] },
      { id: 'harden', minutes: 3, difficulty: 'Easy', source: 'https://www.linkedin.com/help/linkedin', steps: ['Review Where you are signed in and sign out of old sessions.'] },
      { id: 'exit', minutes: 15, difficulty: 'Easy', source: 'https://www.linkedin.com/help/linkedin', steps: ['Under Data privacy, request a copy of your data.', 'Under Account preferences, choose Close account.'] },
    ],
    business: [
      { id: 'check', minutes: 5, difficulty: 'Easy', steps: ['List who holds Super admin on your company Page.'], source: 'https://www.linkedin.com/help/linkedin' },
      { id: 'backup', minutes: 5, difficulty: 'Easy', steps: ['Add a second Super admin from the Page admin tools.'], source: 'https://www.linkedin.com/help/linkedin' },
      { id: 'detach', minutes: 10, difficulty: 'Medium', steps: ['Move ad account billing to a company card and company address.'], source: 'https://www.linkedin.com/help/linkedin' },
      { id: 'harden', minutes: 5, difficulty: 'Easy', steps: ['Remove admins who have left the company.'], source: 'https://www.linkedin.com/help/linkedin' },
      { id: 'exit', minutes: 20, difficulty: 'Medium', steps: ['Transfer Page admin rights before the person who created it leaves.'], source: 'https://www.linkedin.com/help/linkedin' },
    ],
  },
];



// ---- More hand-written sample guides (compact form) ----
type Row = [minutes: number, difficulty: Stage['difficulty'], steps: string[], source?: string, note?: string];
const IDS: StageId[] = ['check', 'backup', 'detach', 'harden', 'exit'];
const rows = (r: Row[]): Stage[] => r.map(([minutes, difficulty, steps, source, note], i) => ({ id: IDS[i], minutes, difficulty, steps, source, note }));
const add = (serviceId: string, personal: Row[], business: Row[]) =>
  GUIDES.push({ serviceId, status: 'Sample', lastChecked: '2026-12-09', personal: rows(personal), business: rows(business) });

const BIZ_GENERIC = (help: string): Row[] => [
  [5, 'Easy', ['List who owns and administers the business account or page.'], help],
  [5, 'Easy', ['Add a second admin so the account does not depend on one person.'], help],
  [10, 'Medium', ['Move the owner and billing contact to a role address on your own domain.'], help],
  [10, 'Medium', ['Require two-step sign-in for admins and remove people who have left.'], help],
  [20, 'Medium', ['Transfer ownership before the person who set it up leaves.'], help],
];

add('apple', [
  [2, 'Easy', ['On iPhone, open Settings, tap your name, then Sign-In & Security.', 'Note the email and phone numbers listed there.'], 'https://support.apple.com/apple-account'],
  [5, 'Easy', ['Check your trusted phone number is current, and add a second one you control.', 'Set up a Recovery Contact, or a Recovery Key if you prefer.'], 'https://support.apple.com/apple-account'],
  [5, 'Easy', ['On account.apple.com, open Sign-In and Security, then Email & Phone Numbers.', 'Change the Apple Account email to your Plan B address and enter the code sent to it.'], 'https://support.apple.com/apple-account', 'If your Apple Account email ends in @icloud.com you can keep it; just make sure your rescue email and phone are current.'],
  [5, 'Medium', ['Add two security keys if you have them.', 'Review the devices signed in with your Apple Account and remove old ones.'], 'https://support.apple.com/apple-account'],
  [20, 'Medium', ['Request a copy of your data at privacy.apple.com.', 'Download photos and files from iCloud before closing anything.', 'Delete the account from privacy.apple.com only if you are leaving for good.'], 'https://privacy.apple.com'],
], BIZ_GENERIC('https://support.apple.com/business'));

add('microsoft', [
  [2, 'Easy', ['Sign in at account.microsoft.com and open Your info, then Account info.', 'Note which email or phone is your primary sign-in alias.'], 'https://support.microsoft.com/account-billing'],
  [5, 'Easy', ['Open Security, then Manage how I sign in.', 'Add the Microsoft Authenticator app or another sign-in method, and create a recovery code.'], 'https://support.microsoft.com/account-billing'],
  [5, 'Easy', ['In Account info, choose Edit account info and add your Plan B address as an alias.', 'Make it the primary alias, then remove the old address once sign-in works.'], 'https://support.microsoft.com/account-billing'],
  [5, 'Easy', ['Add a passkey, or turn on passwordless sign-in.', 'Remove SMS and old email addresses from your sign-in methods.'], 'https://support.microsoft.com/account-billing'],
  [20, 'Medium', ['Download OneDrive files and Outlook.com mail you want to keep.', 'Cancel subscriptions, then follow Microsoft\'s close-your-account page.'], 'https://support.microsoft.com/account-billing'],
], BIZ_GENERIC('https://learn.microsoft.com/microsoft-365/admin'));

add('facebook', [
  [2, 'Easy', ['Open Accounts Center, then Personal details, then Contact info.', 'Note which email and phone numbers are listed.'], 'https://www.facebook.com/help'],
  [5, 'Easy', ['In Accounts Center, open Password and security, then Two-factor authentication.', 'Turn it on with an authenticator app and save the recovery codes.'], 'https://www.facebook.com/help'],
  [5, 'Easy', ['In Contact info, add your Plan B address and confirm it.', 'Remove the old address.'], 'https://www.facebook.com/help'],
  [5, 'Easy', ['Add a passkey if offered.', 'Check Where you\'re logged in and log out of old devices.'], 'https://www.facebook.com/help'],
  [20, 'Medium', ['In Accounts Center, choose Your information and permissions, then Download your information.', 'Delete under Personal details, then Account ownership and control.'], 'https://www.facebook.com/help'],
], BIZ_GENERIC('https://www.facebook.com/business/help'));

add('instagram', [
  [2, 'Easy', ['Open Accounts Center from Instagram settings, then Personal details.', 'Note the email and phone on the account.'], 'https://help.instagram.com'],
  [5, 'Easy', ['In Password and security, turn on two-factor authentication with an authenticator app.', 'Save the backup codes.'], 'https://help.instagram.com'],
  [5, 'Easy', ['In Contact info, add your Plan B address and confirm it, then remove the old one.'], 'https://help.instagram.com', 'Threads uses your Instagram login, so this covers it too.'],
  [5, 'Easy', ['Review Where you\'re logged in and remove old sessions.'], 'https://help.instagram.com'],
  [20, 'Medium', ['Download your information from Accounts Center.', 'Delete under Account ownership and control.'], 'https://help.instagram.com'],
], BIZ_GENERIC('https://help.instagram.com'));

add('netflix', [
  [2, 'Easy', ['Open Account in Netflix and note the email under Membership.'], 'https://help.netflix.com'],
  [3, 'Easy', ['Add a phone number to the account so you can recover it by text.'], 'https://help.netflix.com'],
  [3, 'Easy', ['Choose Change email, enter your Plan B address and confirm it.'], 'https://help.netflix.com'],
  [3, 'Easy', ['Use Sign out of all devices, then sign back in on the ones you use.', 'Turn on a profile lock if others use your account.'], 'https://help.netflix.com'],
  [5, 'Easy', ['Cancel the membership from Account if you are leaving.'], 'https://help.netflix.com'],
], BIZ_GENERIC('https://help.netflix.com'));

add('x', [
  [2, 'Easy', ['Open Settings, then Your account, then Account information, and note the email and phone.'], 'https://help.x.com'],
  [5, 'Easy', ['Under Security and account access, turn on two-factor authentication with an authenticator app.', 'Save the backup code.'], 'https://help.x.com'],
  [3, 'Easy', ['In Account information, change Email to your Plan B address and confirm it.'], 'https://help.x.com'],
  [3, 'Easy', ['Add a passkey if offered.', 'Review Apps and sessions and log out of old ones.'], 'https://help.x.com'],
  [15, 'Easy', ['Download an archive of your data.', 'Deactivate the account if you are leaving.'], 'https://help.x.com'],
], BIZ_GENERIC('https://help.x.com'));

// The authenticator backup has its own page; it reuses the step tree.
GUIDES.push({
  serviceId: 'authenticator', status: 'Sample', lastChecked: '2026-12-09',
  personal: rows([
    [3, 'Easy', [
      'Open your authenticator app and count the accounts in it.',
      'Check whether the codes sync to your mail account: in Google Authenticator, a cloud icon or your profile picture at the top means they do.',
      'List the accounts that send codes by text message instead; those depend on your phone number.',
    ], 'https://support.google.com/accounts/answer/1066447'],
    [10, 'Easy', [
      'Install an authenticator that keeps its own encrypted backup, not tied to your old inbox: for example 2FAS or Ente Auth on any phone, Aegis on Android, or Apple Passwords on iPhone.',
      'Turn on that app\'s encrypted backup and write the backup password down on paper.',
    ], 'https://2fas.com'],
    [15, 'Medium', [
      'In Google Authenticator, open the menu, choose Transfer accounts, then Export accounts, and select all.',
      'Scan the QR codes it shows with the new app. 2FAS, Aegis and Ente Auth can import them.',
      'For apps that cannot export (Authy, Microsoft Authenticator), add each account to the new app again from that service\'s security settings.',
    ], 'https://support.google.com/accounts/answer/1066447', 'Test a code from the new app on each service before you delete anything from the old one.'],
    [10, 'Easy', [
      'Save the recovery codes of your most important accounts (bank, Apple, Microsoft, your new email) on paper or in a password manager.',
      'Set up the authenticator on a second device, or keep its encrypted backup file somewhere safe offline.',
    ]],
    [5, 'Easy', [
      'Once every code works in the new app, remove the accounts from the old app.',
      'Turn off cloud sync to your old mail account in Google Authenticator.',
    ]],
  ]),
  business: rows([
    [5, 'Easy', ['List admin accounts that use authenticator codes and who holds them.']],
    [15, 'Medium', ['Give each admin a second factor: two security keys or an authenticator plus recovery codes.']],
    [15, 'Medium', ['Store shared recovery codes in a company password manager, not in one person\'s inbox or phone.']],
    [15, 'Medium', ['Prefer passkeys or security keys for admin accounts.']],
    [10, 'Easy', ['When someone leaves, move their admin roles and re-enrol their second factors.']],
  ]),
});
export const GUIDE_BY_ID = new Map(GUIDES.map((g) => [g.serviceId, g]));
