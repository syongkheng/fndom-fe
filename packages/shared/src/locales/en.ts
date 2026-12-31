export default {
  nav: {
    login: 'Login',
    profile: 'Profile',
    home: 'Home',
    logout: 'Logout',
    budget: 'Budget',
    wedding: 'Wedding',
    ssKey: 'Siri Shortcuts',
    house: 'House',
    workbench: 'Workbench',
    camera: 'Cameras',
    toggleTheme: 'Toggle light / dark theme',
    menu: 'Open menu',
    menuTitle: 'Menu',
    language: 'Language',
  },
  footer: {
    tagline: 'For your wedding, money and home.',
    allRights: 'All rights reserved',
    betaBadge: 'Beta',
    sections: {
      modules: 'Modules',
      personal: 'Personal',
      plan: 'Plan',
      general: 'General',
    },
    links: {
      home: 'Home',
      profile: 'Profile',
      workbench: 'Workbench',
      privacy: 'Privacy Policy',
      awense: 'Back to awense.com',
    },
  },
  profile: {
    title: 'My Profile',
    subtitle: 'Manage your personal information and account security',

    avatar: {
      change: 'Change photo',
      hint: 'Click photo to upload',
      updated: 'Profile photo updated.',
      uploadFailed: 'Failed to upload photo.',
    },

    username: {
      label: 'Username',
      edit: 'Edit',
      save: 'Save',
      cancel: 'Cancel',
      placeholder: 'Display name',
      updated: 'Username updated.',
      tooShort: 'Username must be at least 3 characters.',
      taken: 'This username is already taken.',
      failed: 'Failed to update username.',
    },

    country: {
      label: 'Country',
      select: 'Select country',
      update: 'Update',
      updated: 'Country updated.',
      failed: 'Failed to update country.',
    },

    password: {
      title: 'Change Password',
      desc: 'Verify your current password before setting a new one.',
      current: 'Current Password',
      new: 'New Password',
      confirm: 'Confirm Password',
      verify: 'Verify',
      verified: 'Verified',
      incorrect: 'Incorrect password.',
      verifyFailed: 'Could not verify password.',
      mismatch: 'Passwords do not match.',
      updated: 'Password changed.',
      failed: 'Failed to change password.',
    },

    logout: {
      title: 'Danger Zone',
      button: 'Log out',
      confirm: 'Are you sure you want to log out?',
      cancel: 'Cancel',
    },

    delete: {
      button: 'Delete account',
      hint: 'Permanently deletes your account and removes your personal details. This cannot be undone.',
      ownerBlocked:
        'An owner account can’t be deleted. Another owner would have to remove your owner role first.',
      title: 'Delete your account?',
      permanent: 'This is permanent. Your account cannot be brought back.',
      removedTitle: 'What is removed',
      removed1: 'Your username, email address, password, country and photo',
      removed2: 'What you bought and where, and your card names',
      removed3: 'Your house plans and their share links',
      removed4: 'Your Siri Shortcuts key, your cameras, and guestbooks you created as the couple',
      keptTitle: 'What stays',
      kept1:
        'The amounts and dates of your transactions, and the last four digits of cards you named, kept anonymously',
      kept2:
        'A guestbook you organised for another couple stays with them, and you can no longer delete it',
      kept3: 'Secret guestbook notes written to you can never be opened again',
      kept4:
        'A guestbook someone else organised for you stays with them, including its title and wishes, which may contain your name',
      kept5: 'Wedding RSVPs sent with your email address stay',
      reuse: 'You can use the same email and username again. A new account starts empty.',
      password: 'Enter your password to confirm',
      passwordRequired: 'Please enter your password.',
      confirm: 'Delete account permanently',
      cancel: 'Keep my account',
      done: 'Your account has been deleted.',
      wrongPassword: 'Incorrect password.',
      tooMany: 'Too many wrong passwords. Please try again in 15 minutes.',
      failed: 'Your account could not be deleted. Please try again later.',
    },
  },
  auth: {
    stepTitles: {
      email: 'Login / Register',
      register: 'Create account',
      login: 'Welcome back',
      verify: 'Verify your email',
    },

    eyebrow: {
      email: 'Sign in or create account',
      register: 'New account',
      login: 'Welcome back',
      verify: 'Verify your email',
    },

    emailChipChange: 'Change',
    forgotPassword: 'Forgot password?',
    forgotPasswordMessage: 'Password reset is not yet available. Please contact support.',

    email: {
      placeholder: 'Email address',
    },

    username: {
      placeholder: 'Display name',
    },

    password: {
      placeholder: 'Password',
      requirements: {
        length: 'At least 8 characters',
        lowercase: 'One lowercase letter',
        uppercase: 'One uppercase letter',
        number: 'One number',
        special: 'One special character',
      },
    },

    verify: {
      hint: 'A 6-digit code was sent to',
      spamHint: "Don't see it? Check your spam or junk folder.",
      resend: "Didn't receive it?",
      resendAction: 'Resend code',
      devHint: 'Dev mode: no email was sent. Enter 111111 to verify.',
    },

    back: {
      useDifferentEmail: '← Use a different email',
    },

    buttons: {
      continue: 'Continue',
      checking: 'Checking...',
      create: 'Create account',
      creating: 'Creating account...',
      login: 'Log in',
      loggingIn: 'Logging in...',
      verify: 'Verify',
      verifying: 'Verifying...',
    },

    errors: {
      network: 'No internet connection. Please check your network.',
      invalid_login_credentials: 'Incorrect email or password.',
      email_not_verified: 'Please verify your email before logging in.',
      email_already_registered: 'This email is already registered.',
      username_already_taken: 'This username is already taken.',
      weak_password: 'Password is too weak. Use at least 8 characters with uppercase, lowercase, a number, and a special character.',
      registration_failed: 'Registration failed. Please try again.',
      code_expired: "Your code has expired. Click 'Resend code' to get a new one.",
      too_many_attempts: 'Too many attempts. Please try again later.',
      max_verify_attempts: "Too many incorrect attempts. Click 'Resend code' for a new code.",
      invalid_request_email: 'Please enter a valid email address.',
      invalid_request_password: 'Password does not meet the requirements.',
      invalid_request_username: 'Username is not valid.',
      invalid_request_generic: 'One or more fields are invalid. Please review your input.',
      unknown: 'Something went wrong. Please try again.',
      login_failed: 'Login failed. Please try again.',
      verify_failed: 'Verification failed. Please try again.',
      resend_failed: 'Could not resend the code. Please try again.',
      invalid_email_format: 'Please enter a valid email address.',
      invalid_otp_format: 'Please enter the 6-digit code from your email.',
    },

    validation: {
      password_required: 'Please input password',
      password_requirements: 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character',
      identity_required: 'Please input username or email',
      identity_min: 'Username must be at least 3 characters',
      email_required: 'Please input email address',
      email_invalid: 'Please input correct email address',
      confirm_password_required: 'Please confirm password',
      confirm_password_mismatch: 'Passwords do not match',
      username_required: 'Please input username',
      username_min: 'Username must be at least 3 characters',
    },

    success: {
      login: 'Login successful',
      register: 'Account created! Check your email for the verification code.',
      verified: 'Email verified! Welcome.',
      resent: 'A new code has been sent to your email.',
      logged_out: 'Logged out successfully.',
    },
  },

  consent: {
    agree: 'I agree that Awense stores my personal data as described in the {policy}.',
    contact: 'I agree that Awense uses my email and message to reply to me, as described in the {policy}.',
    policy: 'Privacy Policy',
    withdraw: 'To withdraw, use the contact form there.',
    required: 'Oops, please tick the box so we can continue.',
    stale: 'Our privacy policy has changed. Please reload the page and try again.',
    dialogTitle: 'One thing before you carry on',
    dialogBody: 'We now ask everyone with an account to agree to how we store their data. You only need to do this once.',
    continue: 'Continue',
    signOut: 'Sign out',
  },

  landing: {
    heading: {
      features: 'What you can do',
      steps: 'How to start',
      facts: 'Good to know',
    },
  },

  common: {
    confirm: 'Confirm',
    save: 'Save',
    delete: 'Delete',
    loading: 'Loading…',
    justAMoment: 'Just a moment…',
    comingSoon: 'Page coming soon.',
    cancel: 'Cancel',
    back: 'Back',
    copy: 'Copy',
  },

  toast: {
    logoutSuccess: 'Logged out successfully.',
    sessionExpired: 'Your session has expired. Please log in again.',
    errorReference: 'Reference: {reference}',
    copyFailed: 'Copy failed. Please copy it by hand.',

    notLoggedIn: 'You are not logged in. Please log in.',
    loginRequired: 'You must be logged in.',
    accessDenied: 'Access denied.',

    apiKeyCopied: 'API key copied to clipboard.',
    apiKeyCopyFailed: 'Copy failed — please copy manually.',
    apiKeyRotated: 'API key rotated. Save your new key.',
    apiKeyRotateFailed: 'Failed to rotate API key.',

    walletSelectAmount: 'Please select or enter an amount.',
    walletTopupSuccess: 'Topped up {amount} successfully.',
    walletTopupFailed: 'Top-up failed. Please try again.',

    chatCopied: 'Copied.',
    chatCopyFailed: 'Copy failed.',
    chatSessionDeleted: 'Session deleted.',
    chatFulfilled: 'Request fulfilled in {ms}ms',

    tgCopied: 'Copied: {text}',
    tgTokenFailed: 'Failed to generate token.',
    tgUploadSuccess: 'Uploaded — file sent to your Telegram DM.',
    tgBotNotStarted: 'Open a private chat with the bot and send /start first, then retry.',
    tgLinkFirst: 'Link your Telegram account first.',
    tgLoadFailed: 'Failed to load media.',
    tgNotFound: 'File not found or access denied.',
    tgDownloadFailed: 'Failed to download.',
    tgInvalidExpiry: 'Enter a valid number of days (0 = never).',
    tgExpiryUpdated: 'Expiry updated.',
    tgExpiryFailed: 'Failed to update expiry.',
    tgDeleteSuccess: 'Deleted {id}.',
    tgDeleteFailed: 'Failed to delete.',
  },
  privacy: {
    title: 'Privacy Policy',
    lastUpdated: 'Last updated: 31 December 2026',
    summary: {
      title: 'The short version',
      i1: 'We log your IP address (with basic browser info) for analytics, security and troubleshooting.',
      i2: 'We use your email address to verify your account and send security notices. No marketing.',
      i3: 'We do not sell your data, show ads, or use third-party tracking scripts.',
    },
    intro:
      'Awense (awense.com) is a small personal project for planning your home and budget. Awense House (house.awense.com) is its 3D floor and furniture planner, Awense Budget (budget.awense.com) keeps track of your spending, and Awense Wedding (wedding.awense.com) is its digital wedding guestbook. This page covers all four addresses: what personal data they collect, why, and what we do with it.',
    contactForm: {
      reveal: 'Question not answered above? Open the contact form',
      gateBody:
        'Most questions are answered in the sections above. Please check them first; we read every message ourselves, so replies can take several days.',
      gateConfirm: 'I have read this policy and it does not answer my question',
      emailLabel: 'Your email (for our reply)',
      emailPlaceholder: "you{'@'}example.com",
      messageLabel: 'Message',
      messagePlaceholder: 'How can we help?',
      honeypotLabel: 'Leave this field empty',
      send: 'Send message',
      sending: 'Sending...',
      sentTitle: 'Message sent',
      sentBody: 'Thanks. We will reply to {email}.',
      errors: {
        emailRequired: 'Please enter your email so we can reply.',
        emailInvalid: 'Please enter a valid email address.',
        messageRequired: 'Please enter a message.',
        messageTooShort: 'Please describe your request in at least {min} characters.',
        tooMany: 'Too many messages. Please try again in 15 minutes.',
        network: 'No internet connection. Please check your network.',
        failed: 'Your message could not be sent. Please try again later.',
      },
    },
    sections: {
      analytics: {
        title: 'IP address and analytics',
        p1: 'When you use Awense, your browser sends small usage events to our server: page views, signing in, registering, verifying your email, signing out, opening a feature and some button clicks. Each event can include:',
        i1: 'The page you are on and the page that referred you',
        i2: 'Your screen size (to check the layout works on phones, tablets and desktops)',
        i3: 'A random session ID created in your browser tab. It is kept in session storage and disappears when you close the tab.',
        i4: 'Your IP address and browser user agent, added by our server from the request',
        i5: 'An account reference code (not your username), if you are signed in',
        p3: 'We use this to understand which features are used, count visitors and fix problems. Your IP address is also used to rate-limit requests (for example, too many login attempts) and appears in our server logs, which we use to investigate errors and abuse. Those logs record the address of each request without its query string, never the contents of what you send, and email addresses and phone numbers that appear in error messages are masked. They also note which of our websites, or which app (such as a Siri Shortcut), a request came from. For signed-in requests they also note your account reference code, and for failed requests the error message.',
        p4: 'We do not use your IP address to build an advertising profile, and we do not sell or share it with anyone for marketing.',
      },
      email: {
        title: 'Email address for verification',
        p1: 'To create an account you give us an email address, a username and a password. We use your email address only to:',
        i1: 'Send a 6-digit verification code when you register. The code expires after 15 minutes.',
        i2: 'Sign you in to your account',
        i3: 'Tell you when your password has been changed, so you can act if it was not you',
        p2: 'We do not send newsletters or marketing emails, and we do not share your email address. Passwords and verification codes are stored only as one-way hashes, and email addresses are masked in our server logs.',
        p3: 'Our emails are sent through Google Gmail, so Google processes each message in order to deliver it.',
      },
      cookies: {
        title: 'Cookies and local storage',
        p1: 'Signing in sets two cookies: a secure, httpOnly session cookie that keeps you signed in, and a security token that protects your account from cross-site request forgery. Both are needed for signing in to work. The two cookies are shared by awense.com, house.awense.com, budget.awense.com and wedding.awense.com, so one sign-in covers all four (they also reach admin.awense.com, our own administration pages). We do not use advertising or tracking cookies.',
        p2: 'Your browser storage also keeps your settings (theme, language) on your own device. The house planner keeps your layout and its own settings there too, under the address house.awense.com. If you create a Siri Shortcuts API key, a copy of it is also kept in that browser. Browser storage is separate for each address, so what is saved on one of awense.com, house.awense.com, budget.awense.com and wedding.awense.com is not carried over to the others. You can clear this at any time in your browser settings.',
      },
      content: {
        title: 'What you save',
        p1: 'Transactions and house plans you save are stored on our server, tied to your account. Only you can see them, unless you create a share link yourself.',
      },
      guestbook: {
        title: 'Wedding digital guestbook',
        p1: 'If you join a wedding guestbook by scanning its QR code or opening its link, you do not need an account. We store:',
        i1: 'the nickname you choose, and your avatar (its styles and colours);',
        i2: 'the messages you write for the screen; and',
        i3: 'any note you write secretly for the couple.',
        p2: 'The selfie is optional. It is read on your phone to suggest colours and is never uploaded or stored by us.',
        p3:
          'Your nickname, avatar and screen messages are shown on a large screen that people at the event can see, and on the phones of other guests who joined the same guestbook. The person who created the guestbook (the organiser) and the couple can read and download your screen messages, and hide or remove anything you send. Secret notes are stored encrypted. They are never shown on the live screen or on other guests’ phones. To open them, the couple sign in with the email named for them on the guestbook and enter a code we send there; an organiser who is not the couple can hide or delete a secret note without reading it. As the site operator we hold the encryption key and have access to what is stored.',
        p4: 'We keep this until the organiser or the couple delete it; there is no automatic deletion. A guestbook created by one of the couple is also deleted when that person deletes their account. A deleted entry is removed from the screen, the organiser page and downloads, but stays in our database until it is erased by hand. To have something removed, ask the organiser. Your phone keeps a key in its browser storage, one for each guestbook you join, so that you return to the same avatar.',
        p5:
          'If you create a guestbook, we also store its title, number of tables and settings, linked to your account, when you agreed to this policy, and the couple’s email address. We use that address to decide which account may manage the guestbook and read its secret notes, and to email it the codes that open them (through Google Gmail). The organiser sees it partly hidden. It is kept with the guestbook, also after the guestbook is deleted, until erased by hand. Deleting the couple’s account replaces their address and, for a guestbook they created, its title and wishes too; a guestbook created for another couple stays with that couple. A guestbook someone else created for you stays with them, including its title and wishes, which may contain your name; only your email address on it is replaced. If you are the couple and want it changed or removed, contact us.',
        p6:
          'The organiser and the couple can also play the day back on a screen: your avatar arriving, your nickname and your screen messages, in the order they happened. The couple can choose to show your secret notes alongside it, with your nickname and avatar, where anyone who can see that screen can read them. Anything hidden or removed is never part of it. For this we also store when each wedding moment was played on the screen, and who caught the bouquet.',
      },
      thirdParty: {
        title: 'Third-party services',
        p1: 'A few services receive data because your browser or our server talks to them directly. Our fonts are served from our own website, not from a font provider.',
        i1: 'Vercel hosts this website, and Amazon Web Services hosts our server.',
        i2: 'OpenStreetMap supplies the map tiles on map pages.',
        i3: 'Telegram delivers messages sent through the contact form below to us.',
        i4: 'Google Gmail delivers our emails.',
      },
      retention: {
        title: 'How long we keep data',
        p1: 'Your account details are kept while your account exists. Analytics events are kept only as long as they are useful for the purposes above. Server logs are kept for 7 days and then deleted automatically.',
        p2: 'If you register but never verify your email, the unverified sign-up is released once the code expires, so the address can be registered again.',
        p3: 'You can delete your account on the Profile page. We keep its records but overwrite what identifies you with a placeholder: your username, email address, password, country and photo; what you bought and where, the card digits on your transactions and your card names; the names and contents of your house plans (share links stop working); the names of your cameras and Siri Shortcuts key; the title and wishes of guestbooks you created as the couple, and your email address as the couple on any guestbook; and the IP address and browser details on your analytics events and on signed-out events from the same browser sessions.',
        p4: 'What stays, no longer linked to your name or email address: the amounts, currencies and dates of your transactions; the last four digits of cards you had named; analytics events under your account reference code; when the account was created; and when you agreed to this policy. Some things that are not part of your account stay as they are and may still name you: a guestbook someone else organised for you stays with them, including its title and wishes, which may contain your name; wedding RSVPs sent with your email address stay; and what guests wrote in your guestbooks is not changed. A guestbook you organised for another couple stays with them. Server logs, which hold IP addresses and account reference codes, are deleted after 7 days as usual. The same email address and username can be used for a new, empty account.',
      },
      choices: {
        title: 'Your choices',
        p1: 'You can ask us for a copy of your personal data or ask us to correct it. You can delete your account yourself on the Profile page (see “How long we keep data” for what is removed and what stays), or ask us to.',
        p2: 'If you block analytics requests (for example, with a browser extension), the site keeps working normally.',
        p3: 'We ask you to agree to this policy before you create an account, or create or join a wedding guestbook, and once if your account was made before we asked. We record the date and time you agreed and which version of this policy it was. A message sent through the contact form also needs your agreement; the version is included with the message. You can withdraw your agreement at any time by telling us through the contact form.',
      },
      changes: {
        title: 'Changes to this policy',
        p1: 'If we change how we handle your data, we will update this page and the date at the top.',
      },
      contact: {
        title: 'Contact',
        p1: 'For any privacy question or request, first check the sections above. If your question is still not answered, use the contact form below and leave the email address you would like us to reply to. Your message is passed to us through Telegram and is not stored on our server; your email address is used only to reply to you.',
      },
    },
  },
}
