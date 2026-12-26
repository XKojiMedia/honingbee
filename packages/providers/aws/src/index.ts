export {
  AWS_ACCESS_KEY_ID_IDENTIFIER,
  AWS_CREDENTIAL_TYPE,
  AWS_PROVIDER_CODE,
  AWS_SECRET_ACCESS_KEY_COMPONENT,
  AwsIamCredentialProvider,
  iamUserName,
  type AwsIamClientResolver,
} from "./iam-credential-provider";
export { createAwsIamClientResolver } from "./aws-client";
export { AwsDetectionProvider } from "./detection-provider";
