
import json
import boto3
from botocore.exceptions import ClientError

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table("ForumQuestions")


def response(status_code, message, data=None):
    body = {"message": message}
    if data is not None:
        body["question"] = data

    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json"
        },
        "body": json.dumps(body)
    }


def lambda_handler(event, context):
    try:
        # Verify Cognito authentication
        auth = event.get("requestContext", {}).get(
            "authorizer", {}
        ).get("jwt", {}).get("claims", {})

        user_id = auth.get("sub")

        if not user_id:
            return response(401, "Unauthorized")

        # Get question ID from API path
        question_id = event.get(
            "pathParameters", {}
        ).get("question_id")

        if not question_id:
            return response(400, "Question ID is required")

        # Increment view count atomically
        result = table.update_item(
            Key={"question_id": question_id},
            UpdateExpression="ADD view_count :inc",
            ConditionExpression=(
                "attribute_exists(question_id) "
                "AND moderation_status = :visible"
            ),
            ExpressionAttributeValues={
                ":inc": 1,
                ":visible": "VISIBLE"
            },
            ReturnValues="UPDATED_NEW"
        )

        view_count = int(result["Attributes"]["view_count"])

        return response(
            200,
            "Question view recorded successfully",
            {
                "question_id": question_id,
                "view_count": view_count
            }
        )

    except dynamodb.meta.client.exceptions.ConditionalCheckFailedException:
        return response(404, "Question not found")

    except ClientError as error:
        print("DynamoDB error:", error.response["Error"]["Code"])
        return response(500, "Could not record question view")

    except Exception as error:
        print("Unexpected error:", str(error))
        return response(500, "Internal server error")

