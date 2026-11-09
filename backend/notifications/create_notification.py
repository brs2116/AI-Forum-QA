import json
import boto3
import uuid
from datetime import datetime, timezone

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

        body = json.loads(event.get("body") or "{}")

        notification = {
            "user_id": user_id,
            "notification_id": str(uuid.uuid4()),
            "message": body.get("message", "You have a new notification."),
            "notification_type": body.get("notification_type", "GENERAL"),
            "question_id": body.get("question_id", ""),
            "is_read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }

        table.put_item(Item=notification)

        return {
            "statusCode": 201,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({
                "message": "Notification created successfully",
                "notification": notification
            })
        }

    except Exception as e:
        print("Error creating notification:", str(e))

        return {
            "statusCode": 500,
            "body": json.dumps({
                "message": "Could not create notification"
            })
        }
    