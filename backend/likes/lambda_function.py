
import json
import os
import boto3
from botocore.exceptions import ClientError

dynamodb = boto3.resource("dynamodb")

QUESTION_LIKES = dynamodb.Table("ForumQuestionLikes")
ANSWER_LIKES = dynamodb.Table("ForumAnswerLikes")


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

        params = event.get("pathParameters") or {}
        question_id = params.get("question_id")
        answer_id = params.get("answer_id")

        if question_id:
            table = QUESTION_LIKES
            item_id = question_id
            id_name = "question_id"
        elif answer_id:
            table = ANSWER_LIKES
            item_id = answer_id
            id_name = "answer_id"
        else:
            return response(400, "Missing question_id or answer_id")

        method = event.get("requestContext", {}).get("http", {}).get("method")
        if not method:
            method = event.get("httpMethod", "")

        key = {
            id_name: item_id,
            "user_id": user_id
        }

        if method == "POST":
            try:
                table.put_item(
                    Item=key,
                    ConditionExpression="attribute_not_exists(user_id)"
                )
            except ClientError as error:
                if error.response["Error"]["Code"] != "ConditionalCheckFailedException":
                    raise

            liked = True

        elif method == "DELETE":
            table.delete_item(Key=key)
            liked = False

        elif method == "GET":
            result = table.get_item(Key=key)
            liked = "Item" in result

        else:
            return response(405, "Method not allowed")

        count_result = table.query(
            KeyConditionExpression=boto3.dynamodb.conditions.Key(id_name).eq(item_id),
            Select="COUNT"
        )

        like_count = count_result.get("Count", 0)

        return response(200, "Like status retrieved", {
            id_name: item_id,
            "liked": liked,
            "like_count": like_count
        })

    except Exception as error:
        print("Like function error:", str(error))
        return response(500, "Unable to process like request")
