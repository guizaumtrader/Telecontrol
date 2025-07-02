Athentication
Signing in

Table of Contents
Getting API ID and API HASH
Logging in as a Bot
Logging in as a User
Using MTProxies and Socks5 Proxies.
Persistent Session
String Session
Store Session
Getting API ID and API HASH
Before working with Telegram’s API, you need to get your own API ID and hash:

Login to your Telegram account with the phone number of the developer account to use.
Click under API Development tools.
A Create new application window will appear. Fill in your application details. There is no need to enter any URL, and only the first two fields (App title and Short name) can currently be changed later.
Click on Create application at the end. Remember that your API hash is secret and Telegram won't let you revoke it. Don’t post it anywhere!
Logging in as a Bot
Using GramJS you can use a bot token to log in. Doing this is simple

JavaScriptTypeScript
const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const stringSession = ""; // leave this empty for now
const BOT_TOKEN = ""; // put your bot token here

(async () => {
  const client = new TelegramClient(
    new StringSession(stringSession),
    apiId,
    apiHash,
    { connectionRetries: 5 }
  );
  await client.start({
    botAuthToken: BOT_TOKEN,
  });
  console.log(client.session.save());
})();
Underneath this is just calling the RAW function ImportBotAuthorization. you can leave the string session empty for now.

Logging in as a User
Logging in as a user is a bit more complex because you'll need to provide callbacks for when you receive the code from telegram. you can use the input package to manage that on Node or prompt on the browser

JavaScriptTypeScript
const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const input = require("input"); // npm i input

const apiId = 123456;
const apiHash = "123456abcdfg";
const stringSession = new StringSession(""); // fill this later with the value from session.save()

(async () => {
  console.log("Loading interactive example...");
  const client = new TelegramClient(stringSession, apiId, apiHash, {
    connectionRetries: 5,
  });
  await client.start({
    phoneNumber: async () => await input.text("number ?"),
    password: async () => await input.text("password?"),
    phoneCode: async () => await input.text("Code ?"),
    onError: (err) => console.log(err),
  });
  console.log("You should now be connected.");
  console.log(client.session.save()); // Save this string to avoid logging in again
  await client.sendMessage("me", { message: "Hello!" });
})();
Using MTProxies and Socks5 Proxies.
You can also use MTProxies or a normal Socks proxy to connect to telegram servers.

JavaScriptTypeScript
const { TelegramClient } = require("telegram");

const apiId = 123456;
const apiHash = "123456abcdfg";

(async () => {
  console.log("Loading interactive example...");
  const client = new TelegramClient("session_name", apiId, apiHash, {
    useWSS: false, // Important. Most proxies cannot use SSL.
    proxy: {
      ip: "123.123.123.123", // Proxy host (IP or hostname)
      port: 123, // Proxy port
      MTProxy: false, // Whether it's an MTProxy or a normal Socks one
      secret: "00000000000000000000000000000000", // If used MTProxy then you need to provide a secret (or zeros).
      socksType: 5, // If used Socks you can choose 4 or 5.
      timeout: 2, // Timeout (in seconds) for connection,
    },
  });
  await client.connect();
  console.log("You should now be connected.");
})();
Persistent Session
To avoid having to logging each time you'll need to save the session after logging in. There are multiple types of sessions with the easiest being StringSession that will provide an Authorization string for you to use again. You can create your own Session by subclassing the MemorySession class.

If you have async logic in your custom session put it in the load() function that's called before loading a session.

String Session
You can import it from telegram/session

JavaScriptTypeScript
const { StringSession } = require("telegram/sessions");
If you're using it for the first login you need to provide an empty String to the constructor

const stringSession = new StringSession("");
After logging in you'll need to call the .save() method to receive the string

You can either do that by calling it directly on the stringSession variable or by using client.session

console.log(client.session.save());
console.log(stringSession.save());
Store Session
Store session uses store2 with the help of node-localstorage to save the session automatically in files. it's useful to save entities so you can access them later with just their ID and lowers the amount of requests needed to the telegram server. You just need to provide a session name to save it with

JavaScriptTypeScript
const { StringSession } = require("telegram/sessions");
const storeSession = new StoreSession("my_session");
const client = new TelegramClient(storeSession, apiId, apiHash, {
  connectionRetries: 5,
});
This session is still in Alpha and not tested that much so it might break. use carefully.

Quick Start
This should set you up in no time!

Table of Contents
Advanced documentation
Installation
Full API
Advanced documentation
Check out the beta documentation beta documentation for all available methods.

PS: work in progress.

Installation
Installing GramJS is a straight forward process:

$ npm i telegram
If you want to use GramJS in a browser please check the advanced installation page.

Once you've installed GramJS, you'll need an API ID and an API hash (read more in Authorization). Get them from https://my.telegram.org/apps:

Afterward, you can use the following code to send a message to yourself.

JavaScriptTypeScript
const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const input = require("input"); // npm i input

const apiId = 123456;
const apiHash = "123456abcdfg";
const stringSession = new StringSession(""); // fill this later with the value from session.save()

(async () => {
  console.log("Loading interactive example...");
  const client = new TelegramClient(stringSession, apiId, apiHash, {
    connectionRetries: 5,
  });
  await client.start({
    phoneNumber: async () => await input.text("Please enter your number: "),
    password: async () => await input.text("Please enter your password: "),
    phoneCode: async () =>
      await input.text("Please enter the code you received: "),
    onError: (err) => console.log(err),
  });
  console.log("You should now be connected.");
  console.log(client.session.save()); // Save this string to avoid logging in again
  await client.sendMessage("me", { message: "Hello!" });
})();
Using session strings is the most reliable way to save your session for now.

Full API
GramJS is still in its early stages but it can access all API methods from telegram using the following

JavaScriptTypeScript
const { Api } = require("telegram/tl");

const result = await client.invoke(
  new Api.channels.CheckUsername({
    username: "testing",
  })
);
console.log("Result is ", result);
All methods and classes are accessible under Api. for a full list of them check out https://gram.js.org/

Advanced Installation
This page will walk you through various types of installation

Table of Contents
Node.js
Browser
Node.js
GramJS works out of the box in node and can be installed from npm:

$ npm i telegram
The package name is telegram not gramjs.

You can also install it from github where you will find the latest changes (possibly not stable):

$ git clone https://github.com/gram-js/gramjs
$ tsc
Browser
GramJS uses webpack to provide a browser file if needed. You can also import it into your project and it will compile fine.

To get a JS file first clone the repo and install all dev dependencies then simply use

$ webpack
you will find the bundle file in the browser folder.

Currently, bundle files aren't provided separately and need to be compiled. GramJS has a telegram group where you can ask for a file if building is out of the option for you.

Integration with React
In this article, we will look at the combination of gramjs and React

After creating the project and installing all the necessary dependencies, you can use gramjs in your projects

Table of Contents
Client launch
Save session
Catching errors
Client launch
In the example below you will see an example of an application that sends a confirmation code and starts the client

JavaScriptTypeScript
import React, { useState } from 'react'

import { TelegramClient } from 'telegram'
import { StringSession } from 'telegram/sessions'

const SESSION = new StringSession('') //create a new StringSession, also you can use StoreSession
const API_ID = 00000000 // put your API id here
const API_HASH = '111eb4dc492d4ae475d575c00bf0aa11' // put your API hash here

const client = new TelegramClient(SESSION, API_ID, API_HASH, { connectionRetries: 5 }) // Immediately create a client using your application data

const initialState = { phoneNumber: '', password: '', phoneCode: '' } // Initialize component initial state

export function App () {
  const [{ phoneNumber, password, phoneCode }, setAuthInfo] = useState(initialState)

  async function sendCodeHandler () {
    await client.connect() // Connecting to the server
    await client.sendCode(
      {
        apiId: API_ID,
        apiHash: API_HASH
      },
      phoneNumber
    )
  }

  async function clientStartHandler () {
    await client.start({ phoneNumber, password: userAuthParamCallback(password), phoneCode: userAuthParamCallback(phoneCode), onError: () => {} })
    await client.sendMessage('me', { message: "You're successfully logged in!" })
  }

  function inputChangeHandler ({ target: { name, value } }) {
    setAuthInfo((authInfo) => ({ ...authInfo, [name]: value }))
  }

  function userAuthParamCallback (param) {
    return async function () {
      return await new (resolve => {
        resolve(param)
      })()
    }
  }

  return (
    <>
      <input
        type="text"
        name="phoneNumber"
        value={phoneNumber}
        onChange={inputChangeHandler}
      />

      <input
        type="text"
        name="password"
        value={password}
        onChange={inputChangeHandler}
      />

      <input type="button" value="start client" onClick={sendCodeHandler} />

      <input
        type="text"
        name="phoneCode"
        value={phoneCode}
        onChange={inputChangeHandler}
      />

      <input type="button" value="insert code" onClick={clientStartHandler} />
    </>
  )
}
Save session
By making a few changes you can save the session

JavaScriptTypeScript
/*
After successfully launching the client, you can call a function client.session.save() that returns the current session, and then save it to  local storage, for example.
Note that we must save only session, having a valid session, you can specify random API_ID and API_HASH
*/

async function clientStartHandler () {
    await client.start({ phoneNumber, password: userAuthParamCallback(password), phoneCode: userAuthParamCallback(phoneCode), onError: () => {} })
    localStorage.setItem('session', JSON.stringify(client.session.save())) // Save session to local storage
    await client.sendMessage('me', { message: "You're successfully logged in!" })
  }

/*
Now we can get the saved session and run the client without re-authorization
*/

const SESSION = new StringSession(JSON.parse(localStorage.getItem('session'))) // Get session from local storage

const client = new TelegramClient(SESSION, API_ID, API_HASH, { connectionRetries: 5 }) // Immediately create a client using your application data
Catching errors
In order to avoid crashes of the application, it is very important to catch errors in all critical parts of the application, for example in the case below

async function clientStartHandler () {
    await client.start({ phoneNumber, password: userAuthParamCallback(password), phoneCode: userAuthParamCallback(phoneCode), onError: () => {} })
    localStorage.setItem('session', JSON.stringify(client.session.save())) // Save session to local storage
    await client.sendMessage('me', { message: "You're successfully logged in!" })
  }
For example, if you try to start the client using an incorrect phone number or send a message to a non-existent user, your application may break or work incorrectly. You can fix this by using try-catch construct and handling the error

async function clientStartHandler () {
    try {
      await client.start({ phoneNumber, password: userAuthParamCallback(password), phoneCode: userAuthParamCallback(phoneCode), onError: () => {} })
      localStorage.setItem('session', JSON.stringify(client.session.save())) // Save session to local storage
      await client.sendMessage('me', { message: "You're successfully logged in!" })
    } catch (error) {
      console.dir(error)
      // Error handling logic
    }
  }

  account.AcceptAuthorization
Sends a Telegram Passport authorization form, effectively sharing data with the service

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.AcceptAuthorization({
      botId: BigInt("-4156887774564"),
      scope: "some string here",
      publicKey: "some string here",
      valueHashes: [
        new Api.SecureValueHash({
          type: new Api.SecureValueTypePersonalDetails({}),
          hash: Buffer.from("arbitrary data here"),
        }),
      ],
      credentials: new Api.SecureCredentialsEncrypted({
        data: Buffer.from("arbitrary data here"),
        hash: Buffer.from("arbitrary data here"),
        secret: Buffer.from("arbitrary data here"),
      }),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
botId	long	Bot ID
scope	string	Telegram Passport element types requested by the service
publicKey	string	Service's public key
valueHashes	Vector<SecureValueHash>	Types of values sent and their hashes
credentials	SecureCredentialsEncrypted	Encrypted values
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.CancelPasswordEmail
Cancel the code that was sent to verify an email to use as 2FA recovery method.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.CancelPasswordEmail({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Two-factor authentication
How to login to a user's account if they have enabled 2FA, how to change password.

account.ChangeAuthorizationSettings
Change authorization settings

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.ChangeAuthorizationSettings({
      hash: BigInt("-4156887774564"),
      encryptedRequestsDisabled: false,
      callRequestsDisabled: false,
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
flags	#	Flags, see TL conditional fields
hash	long	Session ID from the authorization constructor, fetchable using account.getAuthorizations
encryptedRequestsDisabled	flags.0?Bool	Whether to enable or disable receiving encrypted chats: if the flag is not set, the previous setting is not changed
callRequestsDisabled	flags.1?Bool	Whether to enable or disable receiving calls: if the flag is not set, the previous setting is not changed
Result
Bool

Possible errors
Code	Type	Description
400	HASH_INVALID	The provided hash is invalid.
Can bots use this method?
No

Related pages
authorization
Logged-in session

account.getAuthorizations
Get logged-in sessions

account.ChangePhone
Change the phone number of the current account

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.ChangePhone({
      phoneNumber: "some string here",
      phoneCodeHash: "some string here",
      phoneCode: "some string here",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
phoneNumber	string	New phone number
phoneCodeHash	string	Phone code hash received when calling account.sendChangePhoneCode
phoneCode	string	Phone code received when calling account.sendChangePhoneCode
Result
User

Possible errors
Code	Type	Description
400	PHONE_CODE_EMPTY	phone_code is missing.
400	PHONE_CODE_EXPIRED	The phone code you provided has expired.
406	PHONE_NUMBER_INVALID	The phone number is invalid.
400	PHONE_NUMBER_OCCUPIED	The phone number is already in use.
Can bots use this method?
No

Related pages
account.sendChangePhoneCode
Verify a new phone number to associate to the current account

account.CheckUsername
Check if a username is free and can be assigned to a channel/supergroup

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.CheckUsername({
      username: "some string here",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
channel	InputChannel	The channel/supergroup that will assigned the specified username
username	string	The username to check
Result
Bool

Possible errors
Code	Type	Description
400	CHANNELS_ADMIN_PUBLIC_TOO_MUCH	You're admin of too many public channels, make some channels private to change the username of this channel.
400	CHANNEL_INVALID	The provided channel is invalid.
400	CHAT_ID_INVALID	The provided chat id is invalid.
400	USERNAME_INVALID	The provided username is not valid.
Can bots use this method?
No

Related pages
Channels, supergroups, gigagroups and basic groups
How to handle channels, supergroups, gigagroups, basic groups, and what's the difference between them.

account.ConfirmPasswordEmail
Verify an email to use as 2FA recovery method.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.ConfirmPasswordEmail({
      code: "some string here",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
code	string	The phone code that was received after setting a recovery email
Result
Bool

Possible errors
Code	Type	Description
400	CODE_INVALID	Code invalid.
400	EMAIL_HASH_EXPIRED	Email hash expired.
Can bots use this method?
No

Related pages
Two-factor authentication
How to login to a user's account if they have enabled 2FA, how to change password.

account.ConfirmPhone
Confirm a phone number to cancel account deletion, for more info click here »

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.ConfirmPhone({
      phoneCodeHash: "some string here",
      phoneCode: "some string here",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
phoneCodeHash	string	Phone code hash, for more info click here »
phoneCode	string	SMS code, for more info click here »
Result
Bool

Possible errors
Code	Type	Description
400	CODE_HASH_INVALID	Code hash invalid.
400	PHONE_CODE_EMPTY	phone_code is missing.
Can bots use this method?
No

Related pages
Account deletion
How to reset an account if the 2FA password was forgotten.

account.CreateTheme
Create a theme

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.CreateTheme({
      slug: "some string here",
      title: "My very normal title",
      document: new Api.InputDocument({
        id: BigInt("-4156887774564"),
        accessHash: BigInt("-4156887774564"),
        fileReference: Buffer.from("arbitrary data here"),
      }),
      settings: [
        new Api.InputThemeSettings({
          baseTheme: new Api.BaseThemeClassic({}),
          accentColor: 43,
          messageColorsAnimated: true,
          outboxAccentColor: 43,
          messageColors: [43],
          wallpaper: new Api.InputWallPaper({
            id: BigInt("-4156887774564"),
            accessHash: BigInt("-4156887774564"),
          }),
          wallpaperSettings: new Api.WallPaperSettings({
            blur: true,
            motion: true,
            backgroundColor: 43,
            secondBackgroundColor: 43,
            thirdBackgroundColor: 43,
            fourthBackgroundColor: 43,
            intensity: 43,
            rotation: 43,
          }),
        }),
      ],
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
flags	#	Flags, see TL conditional fields
slug	string	Unique theme ID
title	string	Theme name
document	flags.2?InputDocument	Theme file
settings	flags.3?Vector<InputThemeSettings>	Theme settings
Result
Theme

Possible errors
Code	Type	Description
400	THEME_MIME_INVALID	The theme's MIME type is invalid.
Can bots use this method?
No

Related pages

account.DeclinePasswordReset
Abort a pending 2FA password reset, see here for more info »

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.DeclinePasswordReset({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
Bool

Possible errors
Code	Type	Description
400	RESET_REQUEST_MISSING	No password reset is in progress.
Can bots use this method?
No

Related pages
Two-factor authentication
How to login to a user's account if they have enabled 2FA, how to change password


account.DeleteAccount
Delete the user's account from the telegram servers. Can be used, for example, to delete the account of a user that provided the login code, but forgot the 2FA password and no recovery method is configured.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.DeleteAccount({
      reason: "some string here",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
reason	string	Why is the account being deleted, can be empty
Result
Bool

Possible errors
Code	Type	Description
420	2FA_CONFIRM_WAIT_%d	Since this account is active and protected by a 2FA password, we will delete it in 1 week for security purposes. You can cancel this process at any time, you'll be able to reset your account in %d seconds.
Can bots use this method?
No

Related pages
Two-factor authentication
How to login to a user's account if they have enabled 2FA, how to change password.

account.DeleteSecureValue
Delete stored Telegram Passport documents, for more info see the passport docs »

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.DeleteSecureValue({
      types: [new Api.SecureValueTypePersonalDetails({})],
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
types	Vector<SecureValueType>	Document types to delete
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Telegram Passport Manual
Telegram Passport Encryption Details

account.FinishTakeoutSession
Finish account takeout session

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.FinishTakeoutSession({
      success: true,
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
flags	#	Flags, see TL conditional fields
success	flags.0?true	Data exported successfully
Result
Bool

Possible errors
Code	Type	Description
403	TAKEOUT_REQUIRED	A takeout session has to be initialized, first.
Can bots use this method?
No

Related pages

account.GetAccountTTL
Get days to live of account

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.GetAccountTTL({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
AccountDaysTTL

Possible errors
Code	Type	Description
Can bots use this method?
No



Related pages

account.GetAllSecureValues
Get all saved Telegram Passport documents, for more info see the passport docs »

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.GetAllSecureValues({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
Vector<SecureValue>

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Telegram Passport Manual
Telegram Passport Encryption Details

account.GetAuthorizationForm
Returns a Telegram Passport authorization form for sharing data with a service

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetAuthorizationForm({
      botId: BigInt("-4156887774564"),
      scope: "some string here",
      publicKey: "some string here",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
botId	long	User identifier of the service's bot
scope	string	Telegram Passport element types requested by the service
publicKey	string	Service's public key
Result
account.AuthorizationForm

Possible errors
Code	Type	Description
400	PUBLIC_KEY_REQUIRED	A public key is required.
Can bots use this method?
No

Related pages

account.GetAuthorizations
Get logged-in sessions

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.GetAuthorizations({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
account.Authorizations

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetAutoDownloadSettings
Get media autodownload settings

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetAutoDownloadSettings({})
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
account.AutoDownloadSettings

Possible errors
Code	Type	Description
Can bots use this method?
No

account.GetChatThemes
Get all available chat themes

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetChatThemes({
      hash: BigInt("-4156887774564"),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
hash	long	Hash for pagination, for more info click here
Result
account.ChatThemes

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Pagination in the API
How to fetch results from large lists of objects.

account.GetContactSignUpNotification
Whether the user will receive notifications when contacts sign up

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetContactSignUpNotification({})
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetContentSettings
Get sensitive content settings

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.GetContentSettings({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
account.ContentSettings

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetGlobalPrivacySettings
Get global privacy settings

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetGlobalPrivacySettings({})
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
GlobalPrivacySettings

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetMultiWallPapers
Get info about multiple wallpapers

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetMultiWallPapers({
      wallpapers: [
        new Api.InputWallPaper({
          id: BigInt("-4156887774564"),
          accessHash: BigInt("-4156887774564"),
        }),
      ],
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
wallpapers	Vector<InputWallPaper>	Wallpapers to fetch info about
Result
Vector<WallPaper>

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetNotifyExceptions
Returns list of chats with non-default notification settings

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetNotifyExceptions({
      compareSound: true,
      peer: "username",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
flags	#	Flags, see TL conditional fields
compareSound	flags.1?true	If true, chats with non-default sound will also be returned
peer	flags.0?InputNotifyPeer	If specified, only chats of the specified category will be returned
Result
Updates

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetNotifySettings
Gets current notification settings for a given user/group, from all users/all groups.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetNotifySettings({
      peer: "username",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
peer	InputNotifyPeer	Notification source
Result
Returns a PeerNotifySettings object containing current notification settings.

Possible errors
Code	Type	Description
400	PEER_ID_INVALID	The provided peer id is invalid.
Can bots use this method?
No

Related pages

account.GetPassword
Obtain configuration for two-factor authorization with password

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.GetPassword({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
account.Password

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetPasswordSettings
Get private info associated to the password info (recovery email, telegram passport info & so on)

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetPasswordSettings({
      password: new Api.InputCheckPasswordSRP({
        srpId: BigInt("-4156887774564"),
        a: Buffer.from("arbitrary data here"),
        m1: Buffer.from("arbitrary data here"),
      }),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
password	InputCheckPasswordSRP	The password (see SRP)
Result
account.PasswordSettings

Possible errors
Code	Type	Description
400	PASSWORD_HASH_INVALID	The provided password hash is invalid.
Can bots use this method?
No

Related pages
Two-factor authentication
How to login to a user's account if they have enabled 2FA, how to change password.

Telegram Passport Manual

account.GetPrivacy
Get privacy settings of current account

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetPrivacy({
      key: new Api.InputPrivacyKeyStatusTimestamp({}),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
key	InputPrivacyKey	Peer category whose privacy settings should be fetched
Result
account.PrivacyRules

Possible errors
Code	Type	Description
400	PRIVACY_KEY_INVALID	The privacy key is invalid.
Can bots use this method?
No

Related pages

account.GetSavedRingtones
No description found

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetSavedRingtones({
      hash: BigInt("-4156887774564"),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
hash	long	No description found
Result
account.SavedRingtones

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.GetSecureValue
Get saved Telegram Passport document, for more info see the passport docs »

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetSecureValue({
      types: [new Api.SecureValueTypePersonalDetails({})],
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
types	Vector<SecureValueType>	Requested value types
Result
Vector<SecureValue>

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Telegram Passport Manual
Telegram Passport Encryption Details

account.GetTheme
Get installed themes

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetTheme({
      format: "some string here",
      theme: new Api.InputTheme({
        id: BigInt("-4156887774564"),
        accessHash: BigInt("-4156887774564"),
      }),
      documentId: BigInt("-4156887774564"),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
format	string	Theme format, a string that identifies the theming engines supported by the client
hash	long	Hash for pagination, for more info click here
Result
account.Themes

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Pagination in the API
How to fetch results from large lists of object

account.GetThemes
Get installed themes

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetThemes({
      format: "some string here",
      hash: BigInt("-4156887774564"),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
format	string	Theme format, a string that identifies the theming engines supported by the client
hash	long	Hash for pagination, for more info click here
Result
account.Themes

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Pagination in the API
How to fetch results from large lists o

account.GetTmpPassword
Get temporary payment password

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetTmpPassword({
      password: new Api.InputCheckPasswordSRP({
        srpId: BigInt("-4156887774564"),
        a: Buffer.from("arbitrary data here"),
        m1: Buffer.from("arbitrary data here"),
      }),
      period: 43,
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
password	InputCheckPasswordSRP	SRP password parameters
period	int	Time during which the temporary password will be valid, in seconds; should be between 60 and 86400
Result
account.TmpPassword

Possible errors
Code	Type	Description
400	PASSWORD_HASH_INVALID	The provided password hash is invalid.
400	TMP_PASSWORD_DISABLED	The temporary password is disabled.
Can bots use this method?
No

Related pages

account.GetWallPaper
Get info about a certain wallpaper

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetWallPaper({
      wallpaper: new Api.InputWallPaper({
        id: BigInt("-4156887774564"),
        accessHash: BigInt("-4156887774564"),
      }),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
wallpaper	InputWallPaper	The wallpaper to get info about
Result
WallPaper

Possible errors
Code	Type	Description
400	WALLPAPER_INVALID	The specified wallpaper is invalid.
Can bots use this method?
No

Related pages

account.GetWallPapers
Returns a list of available wallpapers.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.GetWallPapers({
      hash: BigInt("-4156887774564"),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
hash	long	Hash for pagination, for more info click here
Result
Vector<WallPaper>

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Pagination in the API
How to fetch results from large lists of objects.

account.GetWebAuthorizations
Get web login widget authorizations

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.GetWebAuthorizations({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
account.WebAuthorizations

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Telegram Login Widget

account.InitTakeoutSession
Initialize account takeout session

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.InitTakeoutSession({
      contacts: true,
      messageUsers: true,
      messageChats: true,
      messageMegagroups: true,
      messageChannels: true,
      files: true,
      fileMaxSize: BigInt("-4156887774564"),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
flags	#	Flags, see TL conditional fields
contacts	flags.0?true	Whether to export contacts
messageUsers	flags.1?true	Whether to export messages in private chats
messageChats	flags.2?true	Whether to export messages in basic groups
messageMegagroups	flags.3?true	Whether to export messages in supergroups
messageChannels	flags.4?true	Whether to export messages in channels
files	flags.5?true	Whether to export files
fileMaxSize	flags.5?int	Maximum size of files to export
Result
account.Takeout

Possible errors
Code	Type	Description
420	TAKEOUT_INIT_DELAY_%d	Wait %d seconds before initializing takeout.
Can bots use this method?
No

Related pages
Channels, supergroups, gigagroups and basic groups
How to handle channels, supergroups, gigagroups, basic groups, and what's the difference between them.

account.InstallTheme
Install a theme

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.InstallTheme({
      dark: true,
      theme: new Api.InputTheme({
        id: BigInt("-4156887774564"),
        accessHash: BigInt("-4156887774564"),
      }),
      format: "some string here",
      baseTheme: new Api.BaseThemeClassic({}),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
flags	#	Flags, see TL conditional fields
dark	flags.0?true	Whether to install the dark version
theme	flags.1?InputTheme	Theme to install
format	flags.2?string	Theme format, a string that identifies the theming engines supported by the client
baseTheme	flags.3?BaseTheme	Indicates a basic theme provided by all clients
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.InstallWallPaper
Install wallpaper

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.InstallWallPaper({
      wallpaper: new Api.InputWallPaper({
        id: BigInt("-4156887774564"),
        accessHash: BigInt("-4156887774564"),
      }),
      settings: new Api.WallPaperSettings({
        blur: true,
        motion: true,
        backgroundColor: 43,
        secondBackgroundColor: 43,
        thirdBackgroundColor: 43,
        fourthBackgroundColor: 43,
        intensity: 43,
        rotation: 43,
      }),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
wallpaper	InputWallPaper	Wallpaper to install
settings	WallPaperSettings	Wallpaper settings
Result
Bool

Possible errors
Code	Type	Description
400	WALLPAPER_INVALID	The specified wallpaper is invalid.
Can bots use this method?
No

Related pages

account.RegisterDevice
Register device to receive PUSH notifications

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.RegisterDevice({
      tokenType: 43,
      token: "some string here",
      appSandbox: false,
      secret: Buffer.from("arbitrary data here"),
      otherUids: [BigInt("-4156887774564")],
      noMuted: true,
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
flags	#	Flags, see TL conditional fields
noMuted	flags.0?true	Avoid receiving (silent and invisible background) notifications. Useful to save battery.
tokenType	int	Device token type.Possible values:1 - APNS (device token for apple push)2 - FCM (firebase token for google firebase)3 - MPNS (channel URI for microsoft push)4 - Simple push (endpoint for firefox's simple push API)5 - Ubuntu phone (token for ubuntu push)6 - Blackberry (token for blackberry push)7 - Unused8 - WNS (windows push)9 - APNS VoIP (token for apple push VoIP)10 - Web push (web push, see below)11 - MPNS VoIP (token for microsoft push VoIP)12 - Tizen (token for tizen push)For 10 web push, the token must be a JSON-encoded object containing the keys described in PUSH updates
token	string	Device token
appSandbox	Bool	If (boolTrue) is transmitted, a sandbox-certificate will be used during transmission.
secret	bytes	For FCM and APNS VoIP, optional encryption key used to encrypt push notifications
otherUids	Vector<long>	List of user identifiers of other users currently using the client
Result
Bool

Possible errors
Code	Type	Description
400	TOKEN_INVALID	The provided token is invalid.
400	WEBPUSH_AUTH_INVALID	The specified web push authentication secret is invalid.
400	WEBPUSH_KEY_INVALID	The specified web push elliptic curve Diffie-Hellman public key is invalid.
400	WEBPUSH_TOKEN_INVALID	The specified web push token is invalid.
Can bots use this method?
No

Related pages
Handling PUSH-notifications
How to subscribe to and handle PUSH notifications

boolTrue
The constructor can be interpreted as a **boolean**true value.

account.ReportPeer
Report a peer for violation of telegram's Terms of Service

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.ReportPeer({
      peer: "username",
      reason: new Api.InputReportReasonSpam({}),
      message: "Hello there!",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
peer	InputPeer	The peer to report
reason	ReportReason	The reason why this peer is being reported
message	string	Comment for report moderation
Result
Bool

Possible errors
Code	Type	Description
400	CHANNEL_PRIVATE	You haven't joined this channel/supergroup.
400	PEER_ID_INVALID	The provided peer id is invalid.
Can bots use this method?
No

Related pages

account.ReportProfilePhoto
Report a profile photo of a dialog

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.ReportProfilePhoto({
      peer: "username",
      photoId: new Api.InputPhoto({
        id: BigInt("-4156887774564"),
        accessHash: BigInt("-4156887774564"),
        fileReference: Buffer.from("arbitrary data here"),
      }),
      reason: new Api.InputReportReasonSpam({}),
      message: "Hello there!",
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
peer	InputPeer	The dialog
photoId	InputPhoto	Dialog photo ID
reason	ReportReason	Report reason
message	string	Comment for report moderation
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.ResendPasswordEmail
Resend the code to verify an email to use as 2FA recovery method.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.ResendPasswordEmail({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Two-factor authentication
How to login to a user's account if they have enabled 2FA, how to change password.

account.ResetAuthorization
Terminates all user's authorized sessions except for the current one.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(
    new Api.account.ResetAuthorization({
      hash: BigInt("-4156887774564"),
    })
  );
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
hash	long	No description found
Result
Bool

Possible errors
Code	Type	Description
406	FRESH_RESET_AUTHORISATION_FORBIDDEN	You can't logout other sessions if less than 24 hours have passed since you logged on the current session.
Can bots use this method?
No

Related pages
account.registerDevice
Register device to receive PUSH notifications

account.ResetNotifySettings
Resets all notification settings from users and groups.

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.ResetNotifySettings({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
Bool

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages

account.ResetPassword
Initiate a 2FA password reset: can only be used if the user is already logged-in, see here for more info »

Example
JavaScriptTypeScript
const { Api, TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

const session = new StringSession(""); // You should put your string session here
const client = new TelegramClient(session, apiId, apiHash, {});

(async function run() {
  await client.connect(); // This assumes you have already authenticated with .start()

  const result = await client.invoke(new Api.account.ResetPassword({}));
  console.log(result); // prints the result
})();
Parameters
Name	Type	Description
Result
account.ResetPasswordResult

Possible errors
Code	Type	Description
Can bots use this method?
No

Related pages
Two-factor authentication
How to login to a user's account if they have enabled 2FA, how to change password.

