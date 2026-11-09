
import json

import boto3
from boto3.dynamodb.conditions import Key, Attr

REGION = "eu-north-1"

questions_table = boto3.resource(
    "dynamodb", region_name=REGION
).Table("ForumQuestions")

answers_table = boto3.resource(
    "dynamodb", region_name=REGION
).Table("ForumAnswers")


def response(status_code, message, data=None):
    result = {"message": message}

    if data is not None:
        result["question"] = data

    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(result, default=str)
    }


def lambda_handler(event, context):
    try:
        # Verify authenticated user
        authorizer = event.get("requestContext", {}).get(
            "authorizer", {}
        )

        claims = authorizer.get("claims", {})

        if not claims:
            claims = authorizer.get("jwt", {}).get("claims", {})

        if not claims.get("sub"):
            return response(401, "Authentication required")

        # Get question ID from URL
        path_parameters = event.get("pathParameters") or {}
        question_id = path_parameters.get("question_id")

        if not question_id:
            return response(400, "Question ID is required")

        # Retrieve the question
        question_result = questions_table.get_item(
            Key={"question_id": question_id}
        )

        question = question_result.get("Item")

        if not question:
            return response(404, "Question not found")

        if question.get("moderation_status") != "VISIBLE":
            return response(404, "Question not available")

        # Retrieve all visible student answers
        student_answers = []
        query_args = {
            "KeyConditionExpression": Key("question_id").eq(
                question_id
            ),
            "FilterExpression": Attr(
                "moderation_status"
            ).eq("VISIBLE"),
            "ScanIndexForward": True
        }

        while True:
            result = answers_table.query(**query_args)

            for item in result.get("Items", []):
                student_answers.append({
                    "answer_type": "STUDENT",
                    "answer_id": item.get("answer_id"),
                    "user_id": item.get("user_id"),
                    "author_name": item.get("author_name", "Student"),
                    "content": item.get("content", ""),
                    "created_at": item.get("created_at")
                })

            last_key = result.get("LastEvaluatedKey")

            if not last_key:
                break

            query_args["ExclusiveStartKey"] = last_key

        # Add the AI answer as a distinct answer
        all_answers = []

        ai_answer = question.get("ai_answer", "").strip()

        if ai_answer:
            all_answers.append({
                "answer_type": "AI",
                "answer_id": "AI-" + question_id,
                "author_name": "AI Answer",
                "content": ai_answer,
                "created_at": question.get("updated_at")
            })

        # Add student answers
        all_answers.extend(student_answers)

        return response(
            200,
            "Question and answers retrieved successfully",
            {
                "question_id": question.get("question_id"),
                "user_id": question.get("user_id"),
                "title": question.get("title"),
                "content": question.get("content"),
                "created_at": question.get("created_at"),
                "answer_status": question.get("answer_status"),
                "moderation_status": question.get(
                    "moderation_status"
                ),
                "answers": all_answers,
                "answer_count": len(all_answers)
            }
        )

    except Exception as error:
        print("Question retrieval error:", str(error))
        return response(500, "Internal server error")
