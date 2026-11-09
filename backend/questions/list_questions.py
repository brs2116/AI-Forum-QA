
import json
import boto3
from boto3.dynamodb.conditions import Attr
from decimal import Decimal

dynamodb = boto3.resource("dynamodb")
questions_table = dynamodb.Table("ForumQuestions")


def decimal_to_number(value):
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    raise TypeError


def lambda_handler(event, context):
    try:
        claims = (
            event.get("requestContext", {})
            .get("authorizer", {})
            .get("jwt", {})
            .get("claims", {})
        )

        if not claims.get("sub"):
            return {
                "statusCode": 401,
                "headers": {"Content-Type": "application/json"},
                "body": json.dumps({"message": "Unauthorized"})
            }

        response = questions_table.scan(
            FilterExpression=Attr("moderation_status").eq("VISIBLE")
        )

        questions = response.get("Items", [])

        while "LastEvaluatedKey" in response:
            response = questions_table.scan(
                FilterExpression=Attr("moderation_status").eq("VISIBLE"),
                ExclusiveStartKey=response["LastEvaluatedKey"]
            )
            questions.extend(response.get("Items", []))

        questions.sort(
            key=lambda question: question.get("created_at", ""),
            reverse=True
        )

        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({
                "message": "Questions retrieved successfully",
                "questions": questions,
                "count": len(questions)
            }, default=decimal_to_number)
        }

    except Exception as error:
        print(f"Error retrieving questions: {str(error)}")

        return {
            "statusCode": 500,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({
                "message": "Could not retrieve questions"
            })
        }
