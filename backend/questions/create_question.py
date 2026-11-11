
import json
import uuid
from datetime import datetime, timezone

import boto3

# AWS configuration
REGION = "eu-north-1"
TABLE_NAME = "ForumQuestions"
MODEL_ID = "amazon.nova-lite-v1:0"

dynamodb = boto3.resource("dynamodb", region_name=REGION)
table = dynamodb.Table(TABLE_NAME)

bedrock = boto3.client("bedrock-runtime", region_name=REGION)


def response(status_code, message, data=None):
    result = {"message": message}

    if data is not None:
        result["question"] = data

    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(result)
    }


def generate_ai_answer(title, content):
    prompt = (
        "You are a helpful educational forum assistant. "
        "Answer the student's question clearly and accurately. "
        "Use simple language and explain difficult terms.\n\n"
        f"Question title: {title}\n"
        f"Question details: {content}"
    )

    request_body = {
        "schemaVersion": "messages-v1",
        "messages": [
            {
                "role": "user",
                "content": [{"text": prompt}]
            }
        ],
        "inferenceConfig": {
            "max_new_tokens": 500,
            "temperature": 0.3
        }
    }

    result = bedrock.invoke_model(
        modelId=MODEL_ID,
        body=json.dumps(request_body),
        contentType="application/json",
        accept="application/json"
    )

    response_body = json.loads(result["body"].read())

    answer = response_body["output"]["message"]["content"][0]["text"]
    return answer.strip()


def lambda_handler(event, context):
    try:
        # Get authenticated user's identity from Cognito claims
        authorizer = event.get("requestContext", {}).get(
            "authorizer", {}
        )

        claims = authorizer.get("claims", {})

        if not claims:
            claims = authorizer.get("jwt", {}).get("claims", {})

        user_id = claims.get("sub")

        # Extract the username from available Cognito claims
        author_name = (
            claims.get("username")
            or claims.get("cognito:username")
            or claims.get("preferred_username")
            or claims.get("name")
            or claims.get("email")
            or "Unknown User"
        )

        if not user_id:
            return response(401, "Authentication required")

        # Read and validate request body
        raw_body = event.get("body") or "{}"

        if isinstance(raw_body, str):
            body = json.loads(raw_body)
        else:
            body = raw_body

        if not isinstance(body, dict):
            return response(400, "Invalid request body")

        title = body.get("title")
        content = body.get("content")

        if not isinstance(title, str) or not isinstance(content, str):
            return response(400, "Title and content must be text")

        title = title.strip()
        content = content.strip()

        if not title or not content:
            return response(400, "Title and content are required")

        if len(title) > 150:
            return response(400, "Title must be 150 characters or fewer")

        if len(content) > 10000:
            return response(400, "Question must be 10000 characters or fewer")

        # Create and save question in DynamoDB
        now = datetime.now(timezone.utc).isoformat()

        question = {
            "question_id": str(uuid.uuid4()),
            "user_id": user_id,
            "author_name": author_name,
            "title": title,
            "content": content,
            "created_at": now,
            "updated_at": now,
            "ai_answer": "",
            "answer_status": "PENDING_AI",
            "moderation_status": "VISIBLE"
        }

        table.put_item(Item=question)

        # Generate and save AI answer
        try:
            answer = generate_ai_answer(title, content)

            updated_at = datetime.now(timezone.utc).isoformat()

            table.update_item(
                Key={"question_id": question["question_id"]},
                UpdateExpression=(
                    "SET ai_answer = :answer, "
                    "answer_status = :status, "
                    "updated_at = :updated"
                ),
                ExpressionAttributeValues={
                    ":answer": answer,
                    ":status": "ANSWERED",
                    ":updated": updated_at
                }
            )

            question["ai_answer"] = answer
            question["answer_status"] = "ANSWERED"
            question["updated_at"] = updated_at

            return response(
                201,
                "Question created and AI answer generated successfully",
                question
            )

        except Exception as ai_error:
            print("AI generation error:", str(ai_error))

            updated_at = datetime.now(timezone.utc).isoformat()

            table.update_item(
                Key={"question_id": question["question_id"]},
                UpdateExpression=(
                    "SET answer_status = :status, "
                    "updated_at = :updated"
                ),
                ExpressionAttributeValues={
                    ":status": "AI_FAILED",
                    ":updated": updated_at
                }
            )

            question["answer_status"] = "AI_FAILED"
            question["updated_at"] = updated_at

            return response(
                201,
                "Question saved, but AI answer generation failed",
                question
            )

    except json.JSONDecodeError:
        return response(400, "Invalid JSON")

    except Exception as error:
        print("Question creation error:", str(error))
        return response(500, "Internal server error")
