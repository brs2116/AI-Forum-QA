import { Amplify } from "aws-amplify";

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: "eu-north-1_HzWhSj2gI",
      userPoolClientId: "8lupahbbh40f9vbcjecg1kr56",
      loginWith: {
        email: true,
      },
    },
  },
});
