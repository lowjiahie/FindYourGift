# 🎄 FindYourGift

Secret Santa 寻宝游戏。每个人藏一份礼物，同时也去找一份；全程匿名，靠便利贴提示和匿名聊天找到礼物，最后在圣诞树下打卡。

**技术栈**：Next.js 16（App Router）+ Tailwind CSS 4 + Supabase（数据库、Email 验证码登录、实时聊天、照片存储）。部署在 Vercel，全部使用免费方案。

---

## 一、项目结构

```
supabase/schema.sql            数据库：表、权限 (RLS)、所有游戏规则函数
supabase/tests/schema.test.mjs 数据库测试：模拟一整局游戏（npm run test:db）
src/app/login                  Email + 6 位验证码登录
src/app/play                   玩家 App：Home / Find Mine / Hide for #NN / Tree
src/app/play/tag               打印礼物标签（含 QR）
src/app/host                   Host 管理后台
src/app/wall                   圣诞树大屏（打卡 QR 每 30 秒换一次）
src/app/api/invite             发送邀请邮件
src/app/api/rescue-photo       Host 救场照片代理（检查防剧透权限，隐藏上传者路径）
```

### 匿名是怎么保证的

- 玩家**完全不能直接读** `assignments`（谁送给谁）这张表，只能调用数据库函数，函数只返回自己的数据。
- 聊天记录只有「对话 ID」和「角色」（santa / hunter / host / system），没有发送者 ID。
- Host 后台只按号码显示状态，看不到配对，也看不到聊天内容。
- **防剧透保护**：Host 自己的玩家号码，后台的救场资料会被挡住。
- 这些规则都在数据库层强制执行，打开浏览器开发者工具也看不到答案。

---

## 二、第一次设置（大约 30 分钟）

### 1. 建 Supabase 项目

1. 到 [supabase.com](https://supabase.com) 注册，新建一个项目（选 Free 方案，区域选离你近的，例如 Singapore）。
2. 打开 **SQL Editor → New query**，把 `supabase/schema.sql` 全部内容贴进去，按 **Run**。
3. 再执行下面这句，设置 Host 账号（换成你自己的两个 email）：

   ```sql
   insert into public.admins (email, player_email)
   values ('你的host管理邮箱@gmail.com', '你自己玩游戏用的邮箱@gmail.com');
   ```

   - `email`：只用来登录 Host 后台的账号，不参加游戏。
   - `player_email`：你自己作为玩家的账号（之后也要加进名单）。防剧透保护靠这个字段。

### 2. 设置 Gmail 发信（免费，不需要域名）

1. 建议专门开一个 Gmail，例如 `findyourgift.xmas@gmail.com`。
2. 在 Google 账号开启**两步验证**，然后到 <https://myaccount.google.com/apppasswords> 生成一个**应用专用密码**（16 位）。
3. Supabase → **Authentication → Emails → SMTP Settings**，打开 Custom SMTP：

   | 栏位 | 值 |
   |---|---|
   | Sender email | 你的 Gmail |
   | Sender name | FindYourGift |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | 你的 Gmail |
   | Password | 刚才的应用专用密码 |

4. **Authentication → Rate Limits**：把每小时可以发的邮件数调高，例如 `100`，否则几十个人同时登录会被挡住。

### 3. 设置邮件模板（一定要做）

**Authentication → Emails → Templates**：

- **Magic Link** 和 **Confirm signup** 这两个模板都要包含验证码 `{{ .Token }}`。例如：

  ```html
  <h2>FindYourGift</h2>
  <p>Your login code:</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
  <p>Enter it in the app. It expires in 1 hour.</p>
  ```

- **Invite user**（Host 按「Send invites」时发出的邀请信）：

  ```html
  <h2>You're invited to FindYourGift 🎄</h2>
  <p>A Secret Santa treasure hunt. Tap to join:</p>
  <p><a href="{{ .ConfirmationURL }}">Join the game</a></p>
  <p>Or open the site later and sign in with this email to get a code.</p>
  ```

另外，**Authentication → Sign In / Providers → Email** 里，确认 Email 登录是开着的，验证码长度（Email OTP Length）设成 `6`。

### 4. 设置网址

**Authentication → URL Configuration**：

- **Site URL**：上线后的网址，例如 `https://findyourgift.vercel.app`（本地测试时先填 `http://localhost:3000`）
- **Redirect URLs**：加上 `http://localhost:3000/**` 和你的 Vercel 网址 `https://findyourgift.vercel.app/**`

### 5. 填环境变量

把 `.env.local` 里的值换成你的（Supabase → **Project Settings → API Keys**）：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...    # publishable key（旧版叫 anon key）
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...             # secret key（旧版叫 service_role），只给服务器用
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

邀请邮件（Host → Guests → Send invites）由网站自己用 Gmail 发送，只通知“你被邀请了”并附上网址，**不含验证码**。需要再加两个只给服务器用的变量：

```
SMTP_USER=你的Gmail地址
SMTP_PASS=Gmail 应用专用密码（16 位，在 Google 账户 → 安全 → 两步验证 → 应用专用密码 生成）
SMTP_FROM_NAME=Christmas Gift Hunt   # 可选，发件人名称
```

⚠️ `SUPABASE_SERVICE_ROLE_KEY` 是最高权限的钥匙，**不要**加 `NEXT_PUBLIC_` 前缀，也不要提交到 Git（`.env.local` 已经在 `.gitignore` 里了）。

### 6. 本地运行

```bash
npm install
npm run dev        # 打开 http://localhost:3000
npm run test:db    # 测试数据库规则（不需要连 Supabase）
```

---

## 三、部署到 Vercel（免费）

1. 把项目推到 GitHub（私有仓库也可以）。
2. [vercel.com](https://vercel.com) → **Add New → Project** → 选这个仓库。
3. 在 **Environment Variables** 填上第 5 步那 4 个变量，其中 `NEXT_PUBLIC_SITE_URL` 填 Vercel 给你的网址。
4. 按 **Deploy**。
5. 回到 Supabase，把 **Site URL** 和 **Redirect URLs** 改成 Vercel 网址。

---

## 四、活动流程（Host 操作）

| 时间 | Host 做什么 | 玩家看到什么 |
|---|---|---|
| 活动前几天 | 用 Host 账号登录 → **Add guests** 贴上「名字, email」名单 → **Send invites** | 收到邀请邮件，用 email 验证码登录，进入 Lobby |
| 抽签 | **Run the draw**（可以勾选「只包含已加入的人」） | 按 **Print all tags** 一次打印全部标签（A4 每张 12 / 20 / 35 个，让大家自己到桌上领）；玩家看到抽签动画，拿到「我的号码」和「我要送的号码」；在 Home 写下想要的礼物，对应的 Santa 在 Hide 页看到（开始寻宝前可修改，记得留时间给大家买礼物） |
| 藏礼物 | 看「Hid their gift」那一栏，催还没藏的人 | Hide for #NN：打印标签、写便利贴、写 2 条备用提示、拍藏点照片 |
| 寻宝 | 在电脑或电视上打开 **Open the big screen**，再按 **Start the hunt** | 便利贴同时解锁，开始匿名聊天，提示到时间自动解锁 |
| 救场 | 找到卡住的人 → **Rescue**：看藏点照片、发 Host 提示、提前解锁提示 | 聊天里出现 Host 的提示 |
| 打卡 | 手机没电的人可以按 **Mark found / Check in** 帮他处理 | 扫礼物标签确认 → 扫大屏 QR → 拍照打卡 |
| 结束 | **End the event** | 聊天关闭，大屏显示结果。按错了可以按 **Reopen the hunt** 重新打开（计时仍从第一次开始算） |

**例外处理**

- **有人缺席**：按 **Remove**。抽签后移除的话，系统会自动把前后两人接上，并通知那位 Santa 改礼物上的号码。
- **抽签后才来的人**：先 **Add guests** 加进名单，然后在藏礼物阶段按 **Add to loop**。
- **测试完要重来**：**Reset the game** 会清空号码、便利贴、聊天和打卡记录，名单保留。

---

## 五、活动当天检查清单

- [ ] Supabase 免费项目**闲置 7 天会自动暂停**。活动前一天登录 Supabase 后台，确认项目是醒着的。
- [ ] 用 3 个测试 email 完整走一遍流程，测完按 **Reset the game**。
- [ ] 确认验证码邮件有寄到（记得提醒大家检查垃圾邮件箱）。
- [ ] 准备好大屏用的电脑，用 Host 账号登录并打开 `/wall`。
- [ ] 提醒每个人打印标签，或者把标签码写在礼物上。

## 六、已有项目更新与验收

代码更新后，在 Supabase SQL Editor 重新执行完整的 `supabase/schema.sql`，让数据库函数和权限同步到最新版。脚本可重复执行，不会重置已有游戏；不要为了更新而按 **Reset the game**。

本地检查：`npm run lint`、`npx tsc --noEmit`、`npm run test:db`、`npm run test:unit`、`npm run build`。生产构建需要访问 Google Fonts，并允许 Turbopack 的本地进程通信。

数据库自动测试已覆盖整局流程、匿名权限、结束后禁止聊天和催促，以及重新配对时清除旧玩家的聊天、照片和进度。上线前仍需用真实 Supabase 和测试邮箱验证验证码收信、邀请链接、双手机实时聊天、照片上传及扫码打卡；打卡码过期时可以直接输入大屏上的新码，保留已选照片。

照片权限更新必须同时部署代码并重新执行数据库脚本：Host 不再直接读取 `spots`，救场照片经服务器代理返回，兼容旧的照片路径；服务器需配置 `SUPABASE_SERVICE_ROLE_KEY`。数据库还会校验打卡／藏点照片确实存在且属于当前玩家，拒绝未受邀账号读取照片墙，并在活动结束后关闭打卡。`checkins` 仍是公开图片桶，已有图片链接不会因这次更新或 Reset game 自动失效。

单元测试覆盖照片代理的权限拒绝和路径隐藏、扫码弹窗关闭后不随轮询重开，以及聊天历史与实时消息合并、断线补拉和重试。聊天会在重连、回到前台及每 8 秒补拉遗漏消息。
