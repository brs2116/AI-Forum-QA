import json
import boto3
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table("ForumNotifications")


def lambda_handler(event, context):
    try:
        claims = (
            event.get("requestContext", {})
            .get("authorizer", {})
            .get("jwt", {})
            .get("claims", {})
        )

        user_id = claims.get("sub")

        if not user_id:
            return {
                "statusCode": 401,
                "body": json.dumps({"message": "Unauthorized"})
            }

        response = table.query(
            KeyConditionExpression=Key("user_id").eq(user_id)
        )

        notifications = response.get("Items", [])

        # Show newest notifications first.
        notifications.sort(
            key=lambda item: item.get("created_at", ""),
            reverse=True
        )

        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({
                "notifications": notifications,
                "count": len(notifications)
            })
        }

    except Exception as e:
        print("Error listing notifications:", str(e))

        return {
            "statusCode": 500,
            "body": json.dumps({
                "message": "Could not retrieve notifications"
            })
        }