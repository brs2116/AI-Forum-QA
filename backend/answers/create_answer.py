import json
import uuid
from datetime import datetime, timezone

import boto3

REGION = "eu-north-1"

dynamodb = boto3.resource("dynamodb", region_name=REGION)

questions_table = dynamodb.Table("ForumQuestions")
answers_table = dynamodb.Table("ForumAnswers")


def response(status_code, message, data=None):
    result = {"message": message}

    if data is not None:
        result["answer"] = data

    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json"
        },
        "body": json.dumps(result, default=str)
    }


def lambda_handler(event, context):
    try:
        # Get authenticated user's Cognito claims
        authorizer = event.get("requestContext", {}).get(
            "authorizer", {}
        )

        claims = authorizer.get("claims", {})

        if not claims:
            claims = authorizer.get("jwt", {}).get("claims", {})

        user_id = claims.get("sub")

        if not user_id:
            return response(401, "Authentication required")

        # Get username from trusted Cognito claims
        author_name = (
            claims.get("username")
            or claims.get("cognito:username")
            or claims.get("preferred_username")
            or claims.get("name")
            or "Student"
        )

        # Get question ID from URL
        path_parameters = event.get("pathParameters") or {}
        question_id = path_parameters.get("question_id")

        if not question_id:
            return response(400, "Question ID is required")

        # Read and validate request body
        raw_body = event.get("body") or "{}"

        if isinstance(raw_body, str):
            body = json.loads(raw_body)
        else:
            body = raw_body

        if not isinstance(body, dict):
            return response(400, "Invalid request body")

        content = body.get("content")

        if not isinstance(content, str):
            return response(400, "Answer content must be text")

        content = content.strip()

        if not content:
            return response(400, "Answer content is required")

        if len(content) > 10000:
            return response(
                400,
                "Answer must be 10000 characters or fewer"
            )

        # Check that the question exists and is visible
        question_result = questions_table.get_item(
            Key={"question_id": question_id}
        )

        question = question_result.get("Item")

        if not question:
            return response(404, "Question not found")

        if question.get("moderation_status") != "VISIBLE":
            return response(404, "Question not available")

        # Create and save the answer
        now = datetime.now(timezone.utc).isoformat()
        answer_id = str(uuid.uuid4())

        answer = {
            "question_id": question_id,
            "created_at_answer_id": f"{now}#{answer_id}",
            "answer_id": answer_id,
            "user_id": user_id,
            "author_name": author_name,
            "content": content,
            "created_at": now,
            "moderation_status": "VISIBLE"
        }

        answers_table.put_item(Item=answer)

        return response(
            201,
            "Student answer submitted successfully",
            answer
        )

    except json.JSONDecodeError:
        return response(400, "Invalid JSON")

    except Exception as error:
        print("Answer creation error:", str(error))
        return response(500, "Internal server error")