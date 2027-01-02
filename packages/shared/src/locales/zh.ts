export default {
  nav: {
    login: '登录',
    profile: '个人资料',
    home: '首页',
    logout: '退出',
    budget: '预算',
    wedding: '婚礼',
    ssKey: 'Siri 捷径',
    house: '房屋',
    workbench: '工作台',
    camera: '相机',
    toggleTheme: '切换浅色 / 深色主题',
    menu: '打开菜单',
    menuTitle: '菜单',
    language: '语言',
  },
  footer: {
    tagline: '办婚礼、记开销、布置家。',
    allRights: '保留所有权利',
    betaBadge: 'Beta',
    sections: {
      modules: '模块',
      personal: '个人',
      plan: '规划',
      general: '通用',
    },
    links: {
      home: '首页',
      profile: '个人资料',
      workbench: '工作台',
      privacy: '隐私政策',
      awense: '返回 awense.com',
    },
  },
  profile: {
    title: '个人资料',
    subtitle: '管理您的个人信息与账户安全',

    avatar: {
      change: '更换头像',
      hint: '点击头像上传',
      updated: '头像已更新',
      uploadFailed: '头像上传失败',
    },

    username: {
      label: '用户名',
      edit: '编辑',
      save: '保存',
      cancel: '取消',
      placeholder: '显示名称',
      updated: '用户名已更新',
      tooShort: '用户名至少需要 3 个字符',
      taken: '该用户名已被占用',
      failed: '用户名更新失败',
    },

    country: {
      label: '国家',
      select: '选择国家',
      update: '更新',
      updated: '国家已更新',
      failed: '更新国家失败',
    },

    password: {
      title: '修改密码',
      desc: '请先验证当前密码，再设置新密码。',
      current: '当前密码',
      new: '新密码',
      confirm: '确认密码',
      verify: '验证',
      verified: '已验证',
      incorrect: '密码错误',
      verifyFailed: '无法验证密码',
      mismatch: '两次输入的密码不一致',
      updated: '密码已修改',
      failed: '修改密码失败',
    },

    logout: {
      title: '危险操作',
      button: '退出登录',
      confirm: '确定要退出登录吗？',
      cancel: '取消',
    },
  },
  auth: {
    stepTitles: {
      email: '登录 / 注册',
      register: '创建账户',
      login: '欢迎回来',
      verify: '验证邮箱',
    },

    eyebrow: {
      email: '登录或创建账户',
      register: '新账户',
      login: '欢迎回来',
      verify: '验证您的邮箱',
    },

    emailChipChange: '更改',
    forgotPassword: '忘记密码？',
    forgotPasswordMessage: '密码重置暂不可用，请联系支持团队。',

    email: {
      placeholder: '邮箱地址',
    },

    username: {
      placeholder: '显示名称',
    },

    password: {
      placeholder: '密码',
      requirements: {
        length: '至少 8 个字符',
        lowercase: '至少一个小写字母',
        uppercase: '至少一个大写字母',
        number: '至少一个数字',
        special: '至少一个特殊字符',
      },
    },

    verify: {
      hint: '6 位验证码已发送至',
      spamHint: '没收到？请检查您的垃圾邮件或垃圾箱文件夹。',
      resend: '没有收到？',
      resendAction: '重新发送',
      devHint: '开发模式：未发送邮件，请输入 111111 进行验证。',
    },

    back: {
      useDifferentEmail: '← 使用其他邮箱',
    },

    buttons: {
      continue: '继续',
      checking: '检查中...',
      create: '创建账户',
      creating: '创建中...',
      login: '登录',
      loggingIn: '登录中...',
      verify: '验证',
      verifying: '验证中...',
    },

    errors: {
      network: '网络连接失败，请检查您的网络。',
      invalid_login_credentials: '邮箱或密码不正确。',
      email_not_verified: '请先验证邮箱后再登录。',
      email_already_registered: '该邮箱已被注册。',
      username_already_taken: '该用户名已被占用。',
      weak_password: '密码强度不足，请使用至少 8 位字符，并包含大写字母、小写字母、数字和特殊字符。',
      registration_failed: '注册失败，请重试。',
      code_expired: '验证码已过期，请点击"重新发送"获取新验证码。',
      too_many_attempts: '尝试次数过多，请稍后再试。',
      max_verify_attempts: '尝试次数过多，请点击"重新发送"获取新验证码。',
      invalid_request_email: '请输入有效的邮箱地址。',
      invalid_request_password: '密码不符合要求。',
      invalid_request_username: '用户名无效。',
      invalid_request_generic: '一个或多个字段无效，请检查您的输入。',
      unknown: '出现了一些问题，请重试。',
      login_failed: '登录失败，请重试。',
      verify_failed: '验证失败，请重试。',
      resend_failed: '无法重新发送验证码，请重试。',
      invalid_email_format: '请输入有效的邮箱地址。',
      invalid_otp_format: '请输入邮件中的 6 位验证码。',
    },

    validation: {
      password_required: '请输入密码',
      password_requirements: '密码至少需要 8 个字符，并包含大写字母、小写字母、数字和特殊字符',
      identity_required: '请输入用户名或邮箱',
      identity_min: '用户名至少需要 3 个字符',
      email_required: '请输入邮箱地址',
      email_invalid: '请输入正确的邮箱地址',
      confirm_password_required: '请确认密码',
      confirm_password_mismatch: '两次密码不一致',
      username_required: '请输入用户名',
      username_min: '用户名至少需要 3 个字符',
    },

    success: {
      login: '登录成功',
      register: '账户已创建！请查收邮件中的验证码。',
      verified: '邮箱已验证！欢迎使用。',
      resent: '新验证码已发送至您的邮箱。',
      logged_out: '已成功退出登录。',
    },
  },

  consent: {
    agree: '我同意 Awense 按照{policy}保存我的个人资料。',
    contact: '我同意 Awense 按照{policy}使用我的邮箱和留言来回复我。',
    policy: '《隐私政策》',
    withdraw: '如需撤回同意，请使用该页面的联系表单。',
    required: '哎呀，请先勾选这个方框，我们才能继续。',
    stale: '隐私政策已更新，请刷新页面后再试一次。',
    dialogTitle: '继续之前，还有一件事',
    dialogBody: '现在我们会请每位有账号的用户同意我们保存资料的方式。只需要做这一次。',
    continue: '继续',
    signOut: '退出登录',
  },

  landing: {
    heading: {
      features: '你可以做什么',
      steps: '怎么开始',
      facts: '须知',
    },
  },

  common: {
    confirm: '确认',
    save: '保存',
    delete: '删除',
    loading: '加载中…',
    justAMoment: '请稍候…',
    comingSoon: '页面即将上线。',
    cancel: '取消',
    back: '返回',
    copy: '复制',
  },

  toast: {
    logoutSuccess: '退出登录成功。',
    sessionExpired: '您的会话已过期，请重新登录。',
    errorReference: '参考编号：{reference}',
    copyFailed: '复制失败，请手动复制。',

    notLoggedIn: '您未登录，请先登录。',
    loginRequired: '您必须先登录。',
    accessDenied: '访问被拒绝。',

    apiKeyCopied: 'API 密钥已复制到剪贴板。',
    apiKeyCopyFailed: '复制失败，请手动复制。',
    apiKeyRotated: 'API 密钥已轮换，请保存新密钥。',
    apiKeyRotateFailed: '轮换 API 密钥失败。',

    walletSelectAmount: '请选择或输入金额。',
    walletTopupSuccess: '成功充值 {amount}。',
    walletTopupFailed: '充值失败，请重试。',

    chatCopied: '已复制。',
    chatCopyFailed: '复制失败。',
    chatSessionDeleted: '会话已删除。',
    chatFulfilled: '请求在 {ms} 毫秒内完成',

    tgCopied: '已复制：{text}',
    tgTokenFailed: '生成令牌失败。',
    tgUploadSuccess: '上传成功 — 文件已发送至您的 Telegram 私信。',
    tgBotNotStarted: '请先与机器人开启私信并发送 /start，然后重试。',
    tgLinkFirst: '请先关联您的 Telegram 账号。',
    tgLoadFailed: '加载媒体失败。',
    tgNotFound: '文件未找到或无访问权限。',
    tgDownloadFailed: '下载失败。',
    tgInvalidExpiry: '请输入有效天数（0 = 永不过期）。',
    tgExpiryUpdated: '有效期已更新。',
    tgExpiryFailed: '更新有效期失败。',
    tgDeleteSuccess: '已删除 {id}。',
    tgDeleteFailed: '删除失败。',
  },
  privacy: {
    title: '隐私政策',
    lastUpdated: '最后更新：2026 年 12 月 31 日',
    summary: {
      title: '简要说明',
      i1: '我们会记录你的 IP 地址（以及基本的浏览器信息），用于统计分析、安全防护和问题排查。',
      i2: '我们只用你的电子邮箱验证账号和发送安全通知，不会发送营销邮件。',
      i3: '我们不出售你的数据，不投放广告，也不使用第三方追踪脚本。',
    },
    intro:
      'Awense（awense.com）是一个用于规划住房和预算的个人小项目。Awense House（house.awense.com）是它的 3D 户型与家具规划器，Awense Budget（budget.awense.com）用于记录你的消费，Awense Wedding（wedding.awense.com）是它的婚礼电子留言册。本页适用于这四个网址，说明它们会收集哪些个人数据、原因，以及我们如何使用这些数据。',
    contactForm: {
      reveal: '上面没有解答你的问题？打开联系表单',
      gateBody: '大部分问题在上面的各个章节中都有解答，请先查看。每条留言都由我们亲自阅读，回复可能需要几天时间。',
      gateConfirm: '我已阅读本政策，但它没有解答我的问题',
      emailLabel: '你的邮箱（用于回复）',
      emailPlaceholder: "you{'@'}example.com",
      messageLabel: '留言',
      messagePlaceholder: '有什么可以帮你？',
      honeypotLabel: '请留空此栏',
      send: '发送留言',
      sending: '发送中...',
      sentTitle: '留言已发送',
      sentBody: '谢谢！我们会回复到 {email}。',
      errors: {
        emailRequired: '请填写邮箱，以便我们回复你。',
        emailInvalid: '请输入有效的邮箱地址。',
        messageRequired: '请输入留言内容。',
        messageTooShort: '请至少用 {min} 个字描述你的请求。',
        tooMany: '留言过于频繁，请 15 分钟后再试。',
        network: '无网络连接，请检查网络。',
        failed: '留言发送失败，请稍后再试。',
      },
    },
    sections: {
      analytics: {
        title: 'IP 地址与统计分析',
        p1: '你在使用 Awense 时，浏览器会向我们的服务器发送一些简单的使用事件：页面浏览、登录、注册、验证邮箱、退出登录、打开某个功能以及部分按钮点击。每个事件可能包含：',
        i1: '你所在的页面以及来源页面',
        i2: '你的屏幕尺寸（用于确认手机、平板和电脑上的布局正常）',
        i3: '浏览器标签页中生成的随机会话 ID，保存在会话存储中，关闭标签页后即消失',
        i4: '服务器从请求中读取的 IP 地址和浏览器 User-Agent',
        i5: '账号参考代码（不是你的用户名，仅在登录时）',
        p3: '这些数据用于了解功能使用情况、统计访客数量和修复问题。你的 IP 地址还用于请求限流（例如登录尝试过多），并会出现在服务器日志中，用于排查错误和滥用行为。日志只记录每个请求的地址（不含查询参数），从不记录你提交的内容；错误信息中出现的邮箱地址和电话号码会被遮盖。日志还会记录请求来自我们的哪个网站，或哪个应用（例如 Siri 捷径）。对于已登录的请求，日志还会记录你的账号参考代码；对于失败的请求，还会记录错误信息。',
        p4: '我们不会用你的 IP 地址建立广告画像，也不会为营销目的出售或分享给任何人。',
      },
      email: {
        title: '用于验证的电子邮箱',
        p1: '创建账号时，你需要提供电子邮箱、用户名和密码。我们只会将你的邮箱用于：',
        i1: '注册时发送 6 位数验证码，验证码 15 分钟后失效',
        i2: '登录你的账号',
        i3: '在密码被修改时通知你，以便在非本人操作时及时处理',
        p2: '我们不会发送新闻简报或营销邮件，也不会分享你的邮箱地址。密码和验证码仅以单向哈希形式保存，服务器日志中的邮箱地址会被遮盖。',
        p3: '我们的邮件通过 Google Gmail 发送，因此 Google 会为投递邮件而处理每封邮件。',
      },
      cookies: {
        title: 'Cookie 与本地存储',
        p1: '登录后会设置两个 Cookie：一个安全的 httpOnly 会话 Cookie，用于保持登录状态；以及一个用于防范跨站请求伪造的安全令牌。两者都是登录所必需的。这两个 Cookie 由 awense.com、house.awense.com、budget.awense.com 和 wedding.awense.com 共用，所以登录一次，四个网址都可使用（它们也会发送到我们自己的管理页面 admin.awense.com）。我们不使用广告或追踪类 Cookie。',
        p2: '浏览器存储还会在你自己的设备上保存你的设置（主题、语言）。住房规划器的布局和它自己的设置也保存在其中，位于 house.awense.com 这个网址下。如果你创建了 Siri 捷径的 API 密钥，该浏览器中还会保存一份副本。每个网址的浏览器存储是分开的，因此保存在 awense.com、house.awense.com、budget.awense.com 或 wedding.awense.com 其中一个网址的内容，不会带到另外三个网址。你可以随时在浏览器设置中清除这些数据。',
      },
      content: {
        title: '你保存的内容',
        p1: '你保存的交易记录和户型方案存储在我们的服务器上，并与你的账号关联。只有你可以查看，除非你自己创建了分享链接。',
      },
      guestbook: {
        title: '婚礼电子留言册',
        p1: '扫描婚礼留言册二维码或打开链接即可加入，无需注册账号。我们会保存：',
        i1: '您选择的昵称，以及您的小人（样式和颜色）；',
        i2: '您写的上屏留言；以及',
        i3: '您写给新人的悄悄话。',
        p2: '自拍为可选项。照片只在您的手机上读取以推荐颜色，我们不会上传或保存。',
        p3:
          '您的昵称、小人和上屏留言会显示在现场大屏幕上，在场人员均可看到；加入同一本留言册的其他来宾也能在自己的手机上看到。创建该留言册的人（主办人）和新人可以查看、下载您的上屏留言，也可以隐藏或删除您发送的任何内容。悄悄话以加密方式保存，不会显示在现场大屏幕上，也不会显示在其他来宾的手机上。新人需要用留言册上登记的新人邮箱登录，并输入发到该邮箱的验证码才能打开；不是新人的主办人可以隐藏或删除悄悄话，但无法阅读。作为网站运营者，我们持有加密密钥，能访问已保存的内容。',
        p4: '上述内容会一直保存，直到主办人或新人删除；不会自动删除。删除后的内容将从大屏、主办人页面和下载文件中移除，但仍保留在数据库中，直至人工清除。如需删除，请联系主办人。您的手机浏览器会为您加入的每本留言册保存一个密钥，方便您回到同一个小人。',
        p5:
          '如果您创建留言册，我们还会保存它的名称、桌数和设置（与您的账号关联）、您同意本政策的时间，以及新人的邮箱地址。我们用这个邮箱判断哪个账号可以管理该留言册并阅读悄悄话，并向它发送打开悄悄话的验证码（通过 Google Gmail）。主办人看到的邮箱是部分遮盖的。它与留言册一起保存（留言册删除后仍保留），直至人工清除。如果您是新人并希望更改或删除，请联系我们。',
        p6:
          '主办人和新人还可以在屏幕上回放当天：您的小人进场、您的昵称和上屏留言，按发生的先后重现。新人可以选择同时显示您的悄悄话（连同您的昵称和小人），能看到该屏幕的人都能读到。被隐藏或删除的内容不会出现在回放中。为此，我们还会保存屏幕上播放各个婚礼环节的时间，以及接到捧花的人。',
      },
      thirdParty: {
        title: '第三方服务',
        p1: '由于你的浏览器或我们的服务器会直接与以下服务通信，它们会获得部分数据。本网站的字体由我们自己的网站提供，而非第三方字体服务。',
        i1: 'Vercel 托管本网站，Amazon Web Services 托管我们的服务器。',
        i2: 'OpenStreetMap 提供地图页面上的地图图块。',
        i3: 'Telegram 负责将下方联系表单中的消息转发给我们。',
        i4: 'Google Gmail 负责投递我们的邮件。',
      },
      retention: {
        title: '数据保留期限',
        p1: '账号信息在账号存在期间保留。统计事件仅在对上述用途有用的期间内保留。服务器日志保留 7 天后自动删除。',
        p2: '如果你注册后从未验证邮箱，验证码失效后该未验证的注册即被释放，该邮箱可以重新注册。',
      },
      choices: {
        title: '你的权利',
        p1: '你可以要求我们提供你的个人数据副本、更正数据，或删除你的账号及相关数据。',
        p2: '如果你屏蔽统计请求（例如使用浏览器扩展），网站仍可正常使用。',
        p3: '在创建账号、创建或加入婚礼留言册之前，我们会请你同意本政策；如果你的账号是在此之前创建的，我们会请你同意一次。我们会记录你同意的日期和时间，以及当时的政策版本。通过联系表单发送消息也需要你的同意，政策版本会随消息一起发送给我们。你可以随时通过联系表单告诉我们撤回同意。',
      },
      changes: {
        title: '政策变更',
        p1: '如果我们改变处理数据的方式，会更新本页面以及顶部的日期。',
      },
      contact: {
        title: '联系我们',
        p1: '如有任何隐私问题或请求，请先查看上面的各个章节。如果仍未得到解答，再通过下方的联系表单留言，并留下希望我们回复的邮箱地址。你的消息会通过 Telegram 转给我们，不会保存在我们的服务器上；你的邮箱只用于回复你。',
      },
    },
  },
}
