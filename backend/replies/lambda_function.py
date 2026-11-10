
import json
import uuid
import boto3
from datetime import datetime, timezone
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb")
replies_table = dynamodb.Table("ForumAnswerReplies")


def response(status_code, message, data=None):
    body = {"message": message}

    if data is not None:
        body.update(data)

    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*"
        },
        "body": json.dumps(body)
    }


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
            return response(401, "Unauthorized")

        author_name = (
            claims.get("username")
            or claims.get("cognito:username")
            or claims.get("preferred_username")
            or claims.get("name")
            or "Student"
        )

        params = event.get("pathParameters") or {}
        answer_id = params.get("answer_id")

        if not answer_id:
            return response(400, "Missing answer_id")

        method = event.get("requestContext", {}).get(
            "http", {}
        ).get("method", event.get("httpMethod", ""))

        if method == "POST":
            try:
                body = json.loads(event.get("body") or "{}")
            except json.JSONDecodeError:
                return response(400, "Invalid JSON body")

            content = body.get("content", "").strip()

            if not content:
                return response(400, "Reply cannot be empty")

            if len(content) > 5000:
                return response(400, "Reply must be 5000 characters or fewer")

            reply = {
                "answer_id": answer_id,
                "reply_id": str(uuid.uuid4()),
                "user_id": user_id,
                "author_name": author_name,
                "content": content,
                "created_at": datetime.now(timezone.utc).isoformat()
            }

            replies_table.put_item(Item=reply)

            return response(201, "Reply created successfully", {
                "reply": reply
            })

        elif method == "GET":
            result = replies_table.query(
                KeyConditionExpression=Key("answer_id").eq(answer_id),
                ScanIndexForward=True,
                Limit=100
            )

            return response(200, "Replies retrieved successfully", {
                "replies": result.get("Items", []),
                "count": result.get("Count", 0)
            })

        return response(405, "Method not allowed")

    except Exception as error:
        print("Answer replies error:", str(error))
        return response(500, "Unable to process answer replies")
